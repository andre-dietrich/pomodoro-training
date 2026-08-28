import { isValidSet, setQualifiesForProgression, evaluateExercise } from "./progression.js";
import { groupSetLogsIntoExposures } from "./loadRecommendation.js";
import { getDayType, getTargetForExercise } from "./planGenerator.js";
import { getE1RMTrendPoints, getExerciseTrendSlopePerWeek } from "./progress.js";
import { toLocalDateString } from "./date.js";

// Mockup-Brief 2026-08-28, "Trainer-Vorschlag Batch 1: Gamification-Mechanik", Abschnitt 1
// ("Punkte-Formel (pro Satz)"): keine last-/volumenbasierte Formel (kein VolumeLoad-/e1RM-Faktor),
// sondern eine Summe fixer, last-unabhängiger Bausteine - fair für Übungen mit und ohne externe
// Last, kein Anreiz fürs bloße Draufladen von Gewicht/Wiederholungen.
export const BASE_POINTS = 10; // jeder vollständig geloggte Satz - belohnt konsequentes Logging.
export const QUALITY_BONUS = 5; // nur bei isValidSet (Technik "good", Pain "none"/"mild").
export const PROGRESSION_BONUS = 10; // nur bei setQualifiesForProgression (§28-Kriterium).

// `set` ist das von SetLogger emittierte { reps, rir, technique, pain, load }, `rules` die auch von
// progression.js erwarteten { lowerReps, upperReps, targetRir }. `plannedSets`/`setIndex` setzen die
// im Brief geforderte "Deckelung pro Exposition auf die im Plan vorgesehene Satzzahl" um - Sätze ab
// dem geplanten Limit (z.B. Extra-Sätze über den Block hinaus) bringen keine weiteren Punkte.
export function calculatePointsForSet(set, rules, { setIndex = 0, plannedSets = Infinity } = {}) {
  if (setIndex >= plannedSets) return 0;

  // §56: Pain>=5 nullt die Punkte explizit - kein Erfolgs-Toast/Konfetti auf einem Satz, der eigentlich
  // den sofortigen Abbruch signalisiert (Sicherheit sticht Score).
  if (set.pain === "severe") return 0;

  let points = BASE_POINTS;
  if (isValidSet(set)) points += QUALITY_BONUS;
  if (setQualifiesForProgression(set, rules)) points += PROGRESSION_BONUS;
  return points;
}

// Mockup-Brief 2026-08-28, "Batch 4: Umsetzungsplan" Punkt 2 ("Wochenübersicht"): gleiche
// Punkte-Rekonstruktion wie der bestehende Tages-Punkte-Chip aus TodayView.vue (Batch 1),
// verallgemeinert auf einen beliebigen Kalendertag statt fest "heute" - vermeidet, dieselbe Logik
// für die 7-Tage-Reihe ein zweites Mal zu schreiben. `exercises`/`sessions` analog zu den bestehenden
// calculateXpEvents-Parametern.
export function getPointsForDate({ setLogs, sessions, exercises, date }) {
  const dayType = getDayType(date);
  if (dayType === null) return 0;

  const dateStr = toLocalDateString(date);
  const dayLogs = setLogs.filter((log) => toLocalDateString(new Date(log.timestamp)) === dateStr);

  return dayLogs.reduce((sum, log) => {
    const exercise = exercises.find((e) => e.id === log.exercise_id);
    if (!exercise) return sum;
    const session = sessions.find((s) => s.id === log.session_id);
    const target = getTargetForExercise(exercise, dayType, session?.day_type === "deload");
    const rules = { lowerReps: target.repRange[0], upperReps: target.repRange[1], targetRir: target.rirRange[0] };
    const set = { reps: log.reps, rir: log.rir, technique: log.technique_score, pain: log.pain_score };
    return sum + calculatePointsForSet(set, rules);
  }, 0);
}

// Mockup-Brief 2026-08-28, Batch 2 Punkt 4 ("Streak-Meilenstein-Badges"): nur ein exakter Treffer
// zählt (kein `>=`) - das Badge ist ein einmaliges Aufblitzen am Tag des Meilensteins, kein
// Dauerzustand (sonst bliebe es z.B. ab Tag 7 bis Tag 29 fälschlich sichtbar).
export const STREAK_MILESTONES = [7, 30, 100];

export function getStreakMilestone(streakDays) {
  return STREAK_MILESTONES.find((milestone) => milestone === streakDays) ?? null;
}

// Mockup-Brief 2026-08-28, "Batch 3: Umsetzungsplan", Punkt 1: Level-XP hängt bewusst NICHT an
// Nutzungshäufigkeit, sondern an physiologisch selten auftretenden, durch die Trainingslogik selbst
// rate-limitierten Ereignissen - siehe Trainer-Vorschlag Abschnitt 3. Die Beträge selbst sind reine
// Balance-Konstanten ohne Trainingswissenschafts-Bezug (vom Orchestrator festgelegt).
export const PROGRESSION_CONFIRMED_XP = 50; // §28 READY_TO_PROGRESS, max. 1x je Übung/Exposition.
export const POSITIVE_TREND_XP = 30; // §50 positive e1RM-Steigung, max. 1x/Woche je Übung.
export const ADHERENCE_XP = 40; // Adhärenz > 80% über die letzten 7 Tage, max. 1x/Woche gesamt.
export const BENCHMARK_COMPLETED_XP = 200; // §44 abgeschlossener 4-Wochen-Benchmark, seltenes Paket.

// §58 verlangt eigentlich abgeschlossene/geplante Blöcke (braucht `sessions`+`equipment`, die
// calculateXpEvents laut Plan-Signatur nicht bekommt). Näherung hier: Anteil der geplanten
// Trainingstage (Mo/Mi/Fr = A, Di/Do = B, siehe planGenerator.getDayType) der letzten 7 Tage, an
// denen mindestens 1 SetLog existiert.
// ponytail: Tages-Log-Anteil statt echter Block-Adhärenz - Upgrade auf calculateAdherence(), sobald
// sessions/equipment an calculateXpEvents durchgereicht werden.
function getAdherenceRatioLast7Days(setLogs, now) {
  const loggedDays = new Set(setLogs.map((log) => toLocalDateString(new Date(log.timestamp))));

  let trainingDays = 0;
  let loggedTrainingDays = 0;
  const cursor = new Date(now);
  for (let i = 0; i < 7; i++) {
    if (getDayType(cursor) != null) {
      trainingDays += 1;
      if (loggedDays.has(toLocalDateString(cursor))) loggedTrainingDays += 1;
    }
    cursor.setDate(cursor.getDate() - 1);
  }

  return trainingDays > 0 ? loggedTrainingDays / trainingDays : 0;
}

// §28: an dieser Übung sind die letzten beiden geloggten Expositionen READY_TO_PROGRESS (bestehende
// evaluateExercise-Logik) - kann physiologisch nicht öfter als etwa alle 1-2 Trainings passieren,
// daher hier keine zusätzliche künstliche Sperre nötig.
function evaluateProgressionConfirmed(exercise, setLogs, now) {
  const exerciseLogs = setLogs.filter((log) => log.exercise_id === exercise.id);
  if (exerciseLogs.length === 0) return false;

  const history = groupSetLogsIntoExposures(exerciseLogs);
  const target = getTargetForExercise(exercise, getDayType(now));
  const rules = { lowerReps: target.repRange[0], upperReps: target.repRange[1], targetRir: target.rirRange[0] };

  return evaluateExercise(history, rules).status === "READY_TO_PROGRESS";
}

// §50: positive kurzfristige e1RM-Steigung. getExerciseTrendSlopePerWeek liefert bereits nur einen
// einzigen aktuellen Wert je Übung (kein Verlauf über mehrere Wochen) - die "max. 1x/Woche"-Deckelung
// aus dem Trainer-Vorschlag ergibt sich damit automatisch aus einem Aufruf von calculateXpEvents.
function evaluateExerciseHasPositiveTrend(exercise, setLogs) {
  const points = getE1RMTrendPoints(setLogs, exercise.id);
  const slope = getExerciseTrendSlopePerWeek(points);
  return slope != null && slope > 0;
}

// Mockup-Brief 2026-08-28, "Batch 3: Umsetzungsplan", Punkt 1: liefert die aktuell zutreffenden
// XP-Events für den laufenden Auswertungszeitraum als reine Momentaufnahme der übergebenen Daten
// (analog zu progress.js#getPersonalRecords) - Persistenz/Vermeidung von Doppel-Vergaben über
// mehrere Aufrufe hinweg (z.B. an unterschiedlichen Tagen derselben Woche) ist bewusst nicht Teil
// dieser Funktion, sondern Aufgabe der aufrufenden Seite/des Stores.
export function calculateXpEvents({ setLogs, exercises, benchmarks, now }) {
  const events = [];

  for (const exercise of exercises) {
    if (evaluateProgressionConfirmed(exercise, setLogs, now)) {
      events.push({ type: "PROGRESSION_CONFIRMED", xp: PROGRESSION_CONFIRMED_XP, exercise_id: exercise.id });
    }
    if (evaluateExerciseHasPositiveTrend(exercise, setLogs)) {
      events.push({ type: "POSITIVE_TREND", xp: POSITIVE_TREND_XP, exercise_id: exercise.id });
    }
  }

  if (getAdherenceRatioLast7Days(setLogs, now) > 0.8) {
    events.push({ type: "ADHERENCE", xp: ADHERENCE_XP });
  }

  // Kein `exercise_id` (benchmarkübergreifend) - Dedup über mehrere Aufrufe hinweg obliegt laut
  // Plan der aufrufenden Seite, z.B. per Abgleich der Anzahl bereits persistierter
  // BENCHMARK_COMPLETED-Events gegen `benchmarks.length`.
  for (const _benchmark of benchmarks) {
    events.push({ type: "BENCHMARK_COMPLETED", xp: BENCHMARK_COMPLETED_XP });
  }

  return events;
}

// Mockup-Brief 2026-08-28, "Batch 3: Umsetzungsplan", Punkt 2: bewusst einfache lineare Kurve statt
// Exponentialkurve, damit die Level-Progression für Nutzer:innen leicht nachvollziehbar bleibt.
export function XP_PER_LEVEL(level) {
  return 100 * level;
}

export function getLevelForXp(totalXp) {
  let level = 1;
  let xpConsumed = 0;
  let xpForNextLevel = XP_PER_LEVEL(level);

  while (totalXp - xpConsumed >= xpForNextLevel) {
    xpConsumed += xpForNextLevel;
    level += 1;
    xpForNextLevel = XP_PER_LEVEL(level);
  }

  return { level, xpIntoLevel: totalXp - xpConsumed, xpForNextLevel };
}
