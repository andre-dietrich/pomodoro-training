// §65: nur Technique=good und Pain=none/mild zählen für Progressionsentscheidungen. Exportiert,
// weil progress.js#getPersonalRecords denselben Filter für PR-Erkennung braucht (§66 PRs sollen
// nicht auf technisch unsauberen oder schmerzhaften Sätzen beruhen).
export function isValidSet(set) {
  return set.technique === "good" && (set.pain === "none" || set.pain === "mild");
}

// §56: erst Pain>=5 ("abbrechen") pausiert die Übung. Alles darunter (0/1-2/3-4) läuft weiter,
// wird aber ab "moderate" (3-4) als Anpassungshinweis in der UI markiert (siehe SetLogger).
function hasSeverePain(exposure) {
  return exposure.sets.some((set) => set.pain === "severe");
}

// §28/§30: Wiederholungen und RIR werden nie einzeln bewertet, sondern immer als Paar - zusammen
// ergeben sie die geschätzte Maximalwiederholungszahl mit dieser Last. 17 @ RIR1 heißt "18 wären
// gegangen", nicht "zu schwer", nur weil RIR1 unter dem Ziel-RIR2 liegt.
export function estimatedRepCapacity(set) {
  return set.reps + set.rir;
}

// Per-set predicates behind the §28/§30 rules, exported so UI (e.g. SetLogger) can warn
// about a single set's values without duplicating the rule logic.
// §27/§28: die Obergrenze muss tatsächlich erreicht sein (hoher RIR ersetzt keine Wiederholungen),
// und die Kapazität muss für die Obergrenze am Ziel-RIR reichen - Wdh über der Obergrenze gleichen
// einen RIR unter dem Ziel aus (9 @1 bei 5-8 @2 = 8 @2).
export function setQualifiesForProgression(set, rules) {
  return isValidSet(set) && set.reps >= rules.upperReps && estimatedRepCapacity(set) >= rules.upperReps + rules.targetRir;
}

// §30: Last zu schwer, wenn die Kapazität nicht einmal für die Untergrenze am Ziel-RIR reicht
// (5-8 @2: Reduktion unter 7, z. B. 4 @2, 5 @1, 6 @0) - weder zu wenig Wdh allein (4 @3 = 5 @2 möglich)
// noch zu wenig RIR allein (17 @1, weit über dem Bereich) lösen sie aus.
export function setNeedsLoadReduction(set, rules) {
  return estimatedRepCapacity(set) < rules.lowerReps + rules.targetRir;
}

function qualifiesForProgression(exposure, rules) {
  return exposure.sets.every((set) => setQualifiesForProgression(set, rules));
}

function needsLoadReduction(exposure, rules) {
  return exposure.sets.some((set) => setNeedsLoadReduction(set, rules));
}

// §30 third trigger ("Technik bricht wiederholt zusammen"): fires when 2 consecutive exposures
// each contain at least one set with technique_score === "failed" (not just "moderate"). Must run
// on raw exposure.sets, not an isValidSet-filtered subset - isValidSet already drops any
// technique !== "good" set, which would make the sets that should trigger this never arrive.
export function historyNeedsLoadReductionForTechnique(history) {
  if (history.length < 2) return false;
  return history.slice(-2).every((exposure) => exposure.sets.some((set) => set.technique === "failed"));
}

export function evaluateExercise(history, rules) {
  if (history.length === 0) {
    return { status: "TRAINING", progressionPending: false };
  }

  const latest = history[history.length - 1];

  if (hasSeverePain(latest)) {
    return { status: "PAUSED_PAIN", progressionPending: false };
  }

  const previous = history.length > 1 ? history[history.length - 2] : null;
  const latestQualifies = qualifiesForProgression(latest, rules);
  const previousQualifies = previous ? qualifiesForProgression(previous, rules) : false;

  if (latestQualifies && previousQualifies) {
    return { status: "READY_TO_PROGRESS", progressionPending: false };
  }

  if (needsLoadReduction(latest, rules) || historyNeedsLoadReductionForTechnique(history)) {
    return { status: "LOAD_REDUCTION_RECOMMENDED", progressionPending: false };
  }

  return { status: "TRAINING", progressionPending: latestQualifies };
}

// §63/§78: bodyweight-ladder fallback for READY_TO_PROGRESS when no added-weight equipment is
// available - picks the next-higher difficulty_rank variation. Returns null at the top rung (rank
// 5) so the caller can surface a "increase volume instead" hint rather than silently no-op'ing.
export function chooseNextDifficultyVariation(exercise, currentVariationId) {
  const sorted = [...exercise.variations].sort((a, b) => a.difficulty_rank - b.difficulty_rank);
  const index = sorted.findIndex((v) => v.id === currentVariationId);
  if (index === -1 || index === sorted.length - 1) return null;
  return sorted[index + 1];
}

// Mockup-Brief 2026-08-28, Batch 9: reiner UI-Wrapper für den "Nächste Laststeigerung"-
// Fortschrittsbalken im Profil (MoreView) - keine neue Regel, nur eine Ableitung aus dem
// evaluateExercise-Ergebnis (§28: zwei aufeinanderfolgende bestätigende Expositionen).
// READY_TO_PROGRESS = beide Expositionen bestätigt (100%), progressionPending = die erste von
// zwei bestätigt (50%), sonst kein Fortschritt Richtung nächster Laststeigerung (0%).
export function progressionPercent(evaluation) {
  if (evaluation.status === "READY_TO_PROGRESS") return 100;
  if (evaluation.progressionPending) return 50;
  return 0;
}

// §31: which variation was trained last (any session, any variation) - defaults to the "base" rung
// (rank 2, not necessarily id "base" - some exercises kept their pre-ladder id like "standard"/
// "pronated" for that rung, difficulty_rank is the only reliable ordering key, see exercises.js)
// if this exercise has never been logged before. No-op for exercises with only one variation.
export function resolveCurrentVariation(ex, setLogs) {
  if (ex.variations.length === 1) return ex.variations[0];
  const last = [...setLogs].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0];
  return (
    ex.variations.find((v) => v.id === last?.variation_id) ??
    ex.variations.find((v) => v.difficulty_rank === 2) ??
    ex.variations[0]
  );
}
