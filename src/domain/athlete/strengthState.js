import { isValidSet, resolveCurrentVariation } from "../progression.js";
import { excludeDeloadSessions, getE1RMTotalTrendPoints, getExerciseTrendSlopePerWeek } from "../progress.js";
import { estimatedOneRepMaxForSet, estimatedOneRepMaxRirAdjusted, e1rmApplies, trendConfidence } from "../metrics.js";
import { classifyRelativeStrength, classifyBodyweightReps, STRENGTH_LEVELS } from "./strengthLevel.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_DAYS = 28;
const PREFERRED_REPS_MIN = 3;
const PREFERRED_REPS_MAX = 10;

function toValidSet(log) {
  return isValidSet({ technique: log.technique_score, pain: log.pain_score });
}

// §38: bester Satz nach e1RM aus den übergebenen Kandidaten (bereits auf das 28-Tage-Fenster und
// - wenn vorhanden - den 3-10-Wdh-Bereich eingeschränkt). null ohne brauchbaren Kandidaten.
// §37/§41 + Controller-Ruling (load_each_kg = eingegebene Einheitslast, Gesamtlast ×2 nur bei
// external_each_hand): e1RM je Satz ausschließlich über metrics.estimatedOneRepMaxForSet - dieselbe
// Basis wie Prognose, Verlauf und Training (Final-Review I3).
function pickBestSet(candidateLogs, exercise) {
  let best = null;
  let bestE1rm = null;

  for (const log of candidateLogs) {
    const e1rm = estimatedOneRepMaxForSet(log, exercise);
    if (e1rm.eachKg == null) continue;
    if (bestE1rm === null || e1rm.eachKg > bestE1rm.eachKg) {
      bestE1rm = e1rm;
      best = log;
    }
  }

  if (!best) return null;

  const load = best.load_each_kg;
  return {
    e1rmEachKg: bestE1rm.eachKg,
    e1rmTotalKg: bestE1rm.totalKg,
    bestSet: {
      load_each_kg: load,
      reps: best.reps,
      rir: best.rir,
      timestamp: best.timestamp,
      e1rmRirAdjustedKg: estimatedOneRepMaxRirAdjusted(load, best.reps, best.rir),
    },
  };
}

// README §103 (Abschnitt zum Zeitpunkt dieses Tasks noch nicht geschrieben, siehe SDD-Plan Task 9)
// + §37-§41/§65: abgeleiteter Kraftstatus einer einzelnen Übung. null, wenn die Übung noch nie
// geloggt wurde (kein einziger roher setLog-Eintrag) - dann taucht sie gar nicht in byExercise auf.
function getExerciseState({ exercise, setLogs, validNonDeloadLogs, now, body, staticInfo }) {
  const rawLogs = setLogs.filter((log) => log.exercise_id === exercise.id);
  if (rawLogs.length === 0) return null;

  // lastTrainedAt ist bewusst fensterunabhängig und ungefiltert (§103: "jeder Log-Eintrag") -
  // anders als alle übrigen Felder unten, die auf validNonDeloadLogs/das 28-Tage-Fenster
  // eingeschränkt sind.
  const lastTrainedAt = rawLogs.reduce(
    (latest, log) => (latest === null || new Date(log.timestamp) > new Date(latest) ? log.timestamp : latest),
    null,
  );

  // §31: welche Variante zuletzt trainiert wurde - über alle rohen Logs dieser Übung, unabhängig
  // von Datenqualität/Deload/Fenster (gleiches Muster wie TrainingView.vue).
  const currentVariation = resolveCurrentVariation(exercise, rawLogs);

  const nowMs = now.getTime();
  const windowStart = nowMs - WINDOW_DAYS * DAY_MS;
  const windowValidLogs = validNonDeloadLogs.filter((log) => {
    if (log.exercise_id !== exercise.id) return false;
    const t = new Date(log.timestamp).getTime();
    return t >= windowStart && t <= nowMs;
  });

  // §31/§103 (review round 1 fix): eine Ladder-Übung wechselt über die Zeit die Variante - Wdh.
  // einer leichteren/schwereren Variante sind nicht mit der aktuell trainierten Variante
  // vergleichbar (z. B. 15 Wdh in der stark assistierten "regression" vs. 10 Wdh in der
  // unassistierten "pronated"). maxReps28d (und damit die Klassifikationsbasis) zählt deshalb nur
  // Sätze der von resolveCurrentVariation bestimmten aktuellen Variante. Für Übungen mit nur einer
  // Variante (alle "load"-Übungen aktuell) ist das ein No-op, da dort ohnehin jeder Log dieselbe
  // variation_id trägt.
  const windowValidLogsForCurrentVariation = windowValidLogs.filter(
    (log) => log.variation_id === currentVariation.id,
  );
  const maxReps28d =
    windowValidLogsForCurrentVariation.length > 0
      ? Math.max(...windowValidLogsForCurrentVariation.map((log) => log.reps))
      : null;

  const isKgMode = e1rmApplies(exercise);

  let e1rmEachKg = null;
  let e1rmTotalKg = null;
  let bestSet = null;
  let e1rmConfidence = null;
  let relativeStrength = null;

  // §41: bodyweight_plus_load/bodyweight erhalten kein kg-e1RM, selbst wenn einzelne Sätze ein
  // load_each_kg (Zusatzgewicht) tragen.
  if (isKgMode) {
    const preferredSets = windowValidLogs.filter(
      (log) => log.reps >= PREFERRED_REPS_MIN && log.reps <= PREFERRED_REPS_MAX,
    );
    // §38: bevorzugt 3-10 Wdh; ohne solche Sätze fällt es auf einen beliebigen gültigen Satz im
    // Fenster zurück - dessen trendConfidence(0) ergibt automatisch "LOW".
    const candidateSets = preferredSets.length > 0 ? preferredSets : windowValidLogs;
    const picked = pickBestSet(candidateSets, exercise);

    if (picked) {
      e1rmEachKg = picked.e1rmEachKg;
      e1rmTotalKg = picked.e1rmTotalKg;
      bestSet = picked.bestSet;
      e1rmConfidence = trendConfidence(preferredSets.length);
      if (body?.massKg != null) {
        relativeStrength = e1rmTotalKg / body.massKg;
      }
    }
  }

  let level = null;
  if (isKgMode) {
    if (relativeStrength != null) {
      level = classifyRelativeStrength({
        pattern: exercise.movement_pattern,
        relativeStrength,
        sex: staticInfo?.sex,
        age: staticInfo?.age,
      });
    }
  } else if (maxReps28d != null) {
    level = classifyBodyweightReps({
      exerciseId: exercise.id,
      variationRank: currentVariation.difficulty_rank,
      maxReps: maxReps28d,
      sex: staticInfo?.sex,
      age: staticInfo?.age,
    });
  }

  // §37/§41: Gesamtlast-e1RM-Trend (dieselbe Basis wie History/Prognose); für bodyweight_plus_load/
  // bodyweight null by design (§41: kein kg-e1RM, auch nicht mit Zusatzgewicht).
  const trendSlopePerWeek = getExerciseTrendSlopePerWeek(getE1RMTotalTrendPoints(validNonDeloadLogs, exercise));

  return {
    e1rmEachKg,
    e1rmTotalKg,
    bestSet,
    e1rmConfidence,
    relativeStrength,
    maxReps28d,
    currentVariationId: currentVariation.id,
    variationRank: currentVariation.difficulty_rank,
    level,
    trendSlopePerWeek,
    lastTrainedAt,
  };
}

// §39/§103: beste Übung eines Bewegungsmusters nach e1rmTotalKg; Muster deren einzige trainierte
// Übung(en) bodyweight-only sind (z. B. vertical_pull -> pull_up) fallen auf den Bodyweight-Level
// der besten dieser Übungen zurück, mit e1rmTotalKg/relativeStrength: null. Ohne jede Klassifikation
// bleibt level: null (nicht "untrained" - das wäre eine erfundene Aussage ohne Datenbasis).
// relativeStrength wird 1:1 vom gewählten byExercise-Eintrag übernommen (dort bereits als
// e1rmTotalKg/massKg berechnet, §39) - Task 25 (Fortschritt > Du) zeigt sie je Muster an.
function pickPatternBest(patternExercises, byExercise) {
  const withE1rm = patternExercises.filter((exercise) => byExercise[exercise.id].e1rmTotalKg != null);
  if (withE1rm.length > 0) {
    const best = withE1rm.reduce((a, b) => (byExercise[b.id].e1rmTotalKg > byExercise[a.id].e1rmTotalKg ? b : a));
    return {
      sourceExerciseId: best.id,
      e1rmTotalKg: byExercise[best.id].e1rmTotalKg,
      relativeStrength: byExercise[best.id].relativeStrength,
      level: byExercise[best.id].level,
    };
  }

  const withLevel = patternExercises.filter((exercise) => byExercise[exercise.id].level != null);
  if (withLevel.length > 0) {
    const best = withLevel.reduce((a, b) =>
      STRENGTH_LEVELS.indexOf(byExercise[b.id].level) > STRENGTH_LEVELS.indexOf(byExercise[a.id].level) ? b : a,
    );
    return { sourceExerciseId: best.id, e1rmTotalKg: null, relativeStrength: null, level: byExercise[best.id].level };
  }

  return { sourceExerciseId: patternExercises[0].id, e1rmTotalKg: null, relativeStrength: null, level: null };
}

// §103: Median der (nicht-null) Pattern-Level, geordnet nach STRENGTH_LEVELS. Bei gerader Anzahl
// zählt bewusst das NIEDRIGERE der beiden mittleren Level (keine Interpolation zwischen
// Kategorien möglich) - null unter 2 bewerteten Mustern (keine sinnvolle Aussage über "insgesamt").
function medianLevel(levels) {
  if (levels.length < 2) return null;
  const sorted = [...levels].sort((a, b) => STRENGTH_LEVELS.indexOf(a) - STRENGTH_LEVELS.indexOf(b));
  return sorted[Math.floor((sorted.length - 1) / 2)];
}

// README §103 (Abschnitt zum Zeitpunkt dieses Tasks noch nicht geschrieben, siehe SDD-Plan Task 9)
// + §37-§41/§55/§65: abgeleiteter Kraftstatus für das Athletenmodell - pro Übung, pro
// Bewegungsmuster und ein Gesamtlevel. Rein lesend/pure, `now` injiziert.
//
// `benchmarks` ist Teil der gemeinsamen Eingabe-"Bag", die das Athletenmodell (Task 9) an alle
// seine Ableitungsfunktionen reicht, wird von dieser Funktion aber (noch) nicht konsumiert - die
// Körpermasse kommt bereits fertig aufgelöst über `body` (siehe bodyState.js) herein.
export function getStrengthState({ setLogs, sessions, benchmarks, exercises, body, static: staticInfo, now }) {
  const nonDeloadLogs = excludeDeloadSessions(setLogs, sessions);
  const validNonDeloadLogs = nonDeloadLogs.filter(toValidSet);

  const byExercise = {};
  for (const exercise of exercises) {
    const state = getExerciseState({ exercise, setLogs, validNonDeloadLogs, now, body, staticInfo });
    if (state) byExercise[exercise.id] = state;
  }

  const byPattern = {};
  const patterns = [...new Set(exercises.map((exercise) => exercise.movement_pattern))];
  for (const pattern of patterns) {
    const patternExercises = exercises.filter(
      (exercise) => exercise.movement_pattern === pattern && byExercise[exercise.id],
    );
    if (patternExercises.length === 0) continue;
    byPattern[pattern] = pickPatternBest(patternExercises, byExercise);
  }

  const levels = Object.values(byPattern)
    .map((entry) => entry.level)
    .filter((level) => level != null);

  return { byExercise, byPattern, overallLevel: medianLevel(levels) };
}
