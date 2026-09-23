import { estimatedOneRepMax, estimatedOneRepMaxForSet, e1rmApplies, linearTrend } from "./metrics.js";
import { getDayType, generateDayPlan } from "./planGenerator.js";
import { detectDeloadNeeded, getDeloadReason, DELOAD_PARAMETERS } from "./benchmark.js";
import { isValidSet } from "./progression.js";
import { toLocalDateString } from "./date.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

// §65/§66: PRs müssen denselben Datenqualitätsfilter wie Progressionsentscheidungen durchlaufen -
// ein technisch unsauberer oder schmerzhafter Satz soll keinen (Erfolgs-)Rekord auslösen können.
//
// Task 24 (Fortschritt › Übersicht): neben den drei PR-Werten selbst (§66) liefert jedes Feld auch
// das Datum ("YYYY-MM-DD", lokal) des Logs, das den Rekord aufgestellt hat - die Übersicht sortiert
// ihre Bestleistungen-Liste danach ("most recent PR date"). Rein additiv, bestehende Aufrufer, die
// nur die drei Werte lesen, sind unverändert.
export function getPersonalRecords(setLogs) {
  const records = {};

  for (const log of setLogs) {
    if (!isValidSet({ technique: log.technique_score, pain: log.pain_score })) continue;

    if (!records[log.exercise_id]) {
      records[log.exercise_id] = {
        maxLoadKg: null,
        maxLoadDate: null,
        maxReps: 0,
        maxRepsDate: null,
        maxE1RM: null,
        maxE1RMDate: null,
      };
    }
    const record = records[log.exercise_id];
    const dateStr = toLocalDateString(new Date(log.timestamp));

    if (log.reps >= record.maxReps) {
      record.maxReps = log.reps;
      record.maxRepsDate = dateStr;
    }

    // Ein e1RM/Höchstgewicht ohne echte externe Last ist bedeutungslos (§40/§41) -
    // z.B. Klimmzüge/Liegestütze mit 0kg Zusatzgewicht bekommen kein Schein-e1RM.
    if (log.load_each_kg) {
      if (record.maxLoadKg == null || log.load_each_kg >= record.maxLoadKg) {
        record.maxLoadKg = log.load_each_kg;
        record.maxLoadDate = dateStr;
      }
      const e1rm = estimatedOneRepMax(log.load_each_kg, log.reps);
      if (record.maxE1RM == null || e1rm >= record.maxE1RM) {
        record.maxE1RM = e1rm;
        record.maxE1RMDate = dateStr;
      }
    }
  }

  return records;
}

// Mockup-Brief 2026-08-28, "Batch 4: Umsetzungsplan" Punkt 2 ("Wochenübersicht"/Wochenziel): reine
// Zähllogik, bewusst kein Adherence-%-Duplikat (§58 bleibt der Fortschritt-Seite vorbehalten, siehe
// Trainer-Reibungspunkt 8 im Brief) - zählt Kalendertage innerhalb einer 7-Tage-Woche ab `weekStart`
// mit mindestens einem gültigen (isValidSet) Satz-Log.
export function getTrainedDaysInWeek(setLogs, weekStart) {
  const validDays = new Set(
    setLogs
      .filter((log) => isValidSet({ technique: log.technique_score, pain: log.pain_score }))
      .map((log) => toLocalDateString(new Date(log.timestamp))),
  );

  let count = 0;
  const cursor = new Date(weekStart);
  for (let i = 0; i < 7; i++) {
    if (validDays.has(toLocalDateString(cursor))) count += 1;
    cursor.setDate(cursor.getDate() + 1);
  }
  return count;
}

// Mockup-Brief 2026-08-28, "Batch 4: Umsetzungsplan" Punkt 3 ("Schnellübersicht"): gleicher
// Datenqualitätsfilter wie getPersonalRecords (isValidSet) - höchste Wiederholungszahl einer Übung
// innerhalb [fromDate, toDate), oder null ohne passende Logs in diesem Zeitraum.
export function getBestRepsInRange(setLogs, exerciseId, fromDate, toDate) {
  const from = fromDate.getTime();
  const to = toDate.getTime();
  let best = null;
  for (const log of setLogs) {
    if (log.exercise_id !== exerciseId) continue;
    if (!isValidSet({ technique: log.technique_score, pain: log.pain_score })) continue;
    const t = new Date(log.timestamp).getTime();
    if (t < from || t >= to) continue;
    best = best == null ? log.reps : Math.max(best, log.reps);
  }
  return best;
}

function isoWeekKey(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNum = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNum).padStart(2, "0")}`;
}

export function getWeeklySetCounts(setLogs) {
  const counts = new Map();

  for (const log of setLogs) {
    const week = isoWeekKey(new Date(log.timestamp));
    counts.set(week, (counts.get(week) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([week, sets]) => ({ week, sets }));
}

// §60: nur 7 der 9 echten `movement_pattern`-Werte aus data/exercises.js haben eine
// README-Zieldefinition (Wochenzielmodell) - vertical_push/calf bleiben absichtlich ohne
// Eintrag, dafür darf kein Wert erfunden werden (Mockup-Brief 2026-08-28, Batch 6).
export const WEEKLY_SET_TARGETS = {
  horizontal_push: 10,
  vertical_pull: 10,
  knee_dominant: 10,
  horizontal_pull: 10,
  hip_hinge: 10,
  shoulder_accessory: 8,
  core: 4,
};

// Alle 9 echten movement_pattern-Werte aus data/exercises.js, in fester Anzeige-Reihenfolge.
const ALL_MOVEMENT_PATTERNS = [
  "horizontal_push",
  "vertical_pull",
  "horizontal_pull",
  "knee_dominant",
  "hip_hinge",
  "vertical_push",
  "shoulder_accessory",
  "core",
  "calf",
];

// Mockup-Brief 2026-08-28, Batch 6 Punkt 1: Satz-Zählung je Bewegungsmuster für die aktuell
// laufende Kalenderwoche (7 Tage ab weekStart, analog getTrainedDaysInWeek). Gleicher
// Datenqualitätsfilter (isValidSet) wie die übrigen Zähler in dieser Datei. Liefert immer alle 9
// echten Muster, auch die zwei ohne README-Zielwert (siehe WEEKLY_SET_TARGETS) - Bewertung
// erreicht/nicht-erreicht ist Sache der aufrufenden UI.
export function getWeeklySetCountsByPattern(setLogs, exercises, weekStart) {
  const patternByExerciseId = new Map(exercises.map((e) => [e.id, e.movement_pattern]));
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);

  const counts = new Map(ALL_MOVEMENT_PATTERNS.map((pattern) => [pattern, 0]));

  for (const log of setLogs) {
    if (!isValidSet({ technique: log.technique_score, pain: log.pain_score })) continue;
    const t = new Date(log.timestamp);
    if (t < weekStart || t >= weekEnd) continue;

    const pattern = patternByExerciseId.get(log.exercise_id);
    if (!counts.has(pattern)) continue;
    counts.set(pattern, counts.get(pattern) + 1);
  }

  return ALL_MOVEMENT_PATTERNS.map((pattern) => ({ pattern, sets: counts.get(pattern) }));
}

export function calculateAdherence(sessions, equipment, { fromDate, toDate }) {
  let planned = 0;

  for (let d = new Date(fromDate); d <= toDate; d.setDate(d.getDate() + 1)) {
    const dayType = getDayType(d);
    if (!dayType) continue;
    planned += generateDayPlan({ dayType, equipment }).blocks.length;
  }

  const completed = sessions.filter((s) => s.completed && s.day_type !== "calibration").length;

  return planned > 0 ? completed / planned : null;
}

// Anzeige-Verlauf "Geschätztes Maximum" (§37/§41, Final-Review I3): Gesamtlast-e1RM je Satz über
// estimatedOneRepMaxForSet - leer für Übungen, denen §41 kein kg-e1RM erlaubt. Verlauf (History),
// Training-Sparkline/-Trend und athlete.strength.trendSlopePerWeek teilen diese Basis mit der
// Prognose (forecast.getReliableE1rmSeries) und dem Athletenmodell (e1rmTotalKg).
export function getE1RMTotalTrendPoints(setLogs, exercise) {
  if (!e1rmApplies(exercise)) return [];
  const points = [];
  for (const log of setLogs) {
    if (log.exercise_id !== exercise.id) continue;
    const { totalKg } = estimatedOneRepMaxForSet(log, exercise);
    if (totalKg == null) continue;
    points.push({ t: new Date(log.timestamp).getTime(), value: totalKg });
  }
  return points.sort((a, b) => a.t - b.t);
}

export function getE1RMTrendPoints(setLogs, exerciseId) {
  return setLogs
    .filter((log) => log.exercise_id === exerciseId && log.load_each_kg)
    .map((log) => ({
      t: new Date(log.timestamp).getTime(),
      value: estimatedOneRepMax(log.load_each_kg, log.reps),
    }))
    .sort((a, b) => a.t - b.t);
}

// §50: mind. 4 Messpunkte, und die müssen sich über eine nennenswerte Zeitspanne erstrecken -
// sonst kippt die "pro Woche"-Hochrechnung ins Absurde (zwei Sätze derselben frühen Session
// liegen ggf. nur Minuten auseinander) oder, bei exakt identischem Zeitstempel, in NaN.
const MIN_TREND_POINTS = 4;
const MIN_TREND_SPAN_MS = WEEK_MS;

// §50/§92: liefert die kurzfristige e1RM-Steigung in kg/Woche, oder null wenn (noch) nicht
// genug/zu eng beieinanderliegende Datenpunkte für eine sinnvolle Hochrechnung vorliegen.
// Erwartet nach Zeit aufsteigend sortierte Punkte, wie sie getE1RMTrendPoints liefert.
export function getExerciseTrendSlopePerWeek(points) {
  if (points.length < MIN_TREND_POINTS) return null;
  const span = points[points.length - 1].t - points[0].t;
  if (span < MIN_TREND_SPAN_MS) return null;
  return linearTrend(points).slope * WEEK_MS;
}

// §35.3/§55: start of the exercise's current, uninterrupted run of day_type "deload"
// sessions (walking oldest -> newest, resetting whenever a non-deload session appears).
// null if the exercise isn't currently mid-streak.
function findDeloadStreakStart(sessions, exerciseId) {
  const relevant = [...sessions]
    .filter((s) => s.exercise_id === exerciseId && s.completed)
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  let streakStart = null;
  for (const s of relevant) {
    if (s.day_type === "deload") {
      if (streakStart === null) streakStart = s.date;
    } else {
      streakStart = null;
    }
  }
  return streakStart;
}

// §55: is this specific exercise currently in a deload?
// Once a session is logged with day_type "deload", the deload stays active (sticky, ignoring
// the raw e1RM/recovery trend in the meantime) for DELOAD_PARAMETERS.durationWeeks from the
// start of that streak — not extended by each further deload session. Only once that window has
// elapsed is the raw trend (e1RM decline + recovery signals) checked again to decide freshly.
export function isDeloadActiveForExercise({ setLogs, exerciseId, recoveryLogs, sessions = [], now = new Date() }) {
  const streakStart = findDeloadStreakStart(sessions, exerciseId);
  if (streakStart) {
    const windowEnd = new Date(streakStart).getTime() + DELOAD_PARAMETERS.durationWeeks * 7 * DAY_MS;
    if (now.getTime() < windowEnd) return true;
  }

  // The deliberately eased deload sets themselves must not feed the raw trend once the sticky
  // window lapses — otherwise their own reduced e1RM re-triggers/extends the deload indefinitely.
  const e1rmPoints = getE1RMTrendPoints(excludeDeloadSessions(setLogs, sessions), exerciseId);
  return detectDeloadNeeded({ e1rmPoints, recoveryLogs }) === "DELOAD_RECOMMENDED";
}

// §55: which signal (fatigue vs. joint pain) is currently driving the deload recommendation for
// this exercise, based on the live/raw trend — for user-facing messaging only. Can be null even
// while isDeloadActiveForExercise is sticky-true (the live signal that started the streak faded).
export function getDeloadReasonForExercise({ setLogs, exerciseId, recoveryLogs, sessions = [] }) {
  const e1rmPoints = getE1RMTrendPoints(excludeDeloadSessions(setLogs, sessions), exerciseId);
  return getDeloadReason({ e1rmPoints, recoveryLogs });
}

// §55: a deload session's eased RIR target trivially "qualifies" for progression, so its sets
// must not count toward the following normal session's progression/reduction evaluation.
export function excludeDeloadSessions(setLogs, sessions) {
  const deloadSessionIds = new Set(sessions.filter((s) => s.day_type === "deload").map((s) => s.id));
  return setLogs.filter((log) => !deloadSessionIds.has(log.session_id));
}

// Redesign-Plan Batch 3 / Mockup-Brief 2026-08-28 Batch 2 Punkt 2: reine Motivationsanzeige
// (Streak-Badge), keine Trainingslogik. Zählt aufeinanderfolgende Kalendertage mit mindestens
// einem Satz-Log, rückwärts ab `now`. Ein noch nicht geloggter heutiger Tag bricht die laufende
// Serie für sich allein noch nicht (der Tag ist ja noch nicht vorbei) - erst ein vollständig
// ausgelassener, ungeschützter Tag tut das.
//
// Optionaler dritter Parameter `recoveryLogs`: ein Tag ohne Satz-Log, aber mit einem
// recoveryLogs-Eintrag für dieses Datum und gesetztem `paused_reason` (bewusst vom Nutzer als
// Pausentag markiert, z.B. Schmerz/Krankheit/Deload/Reise), wird beim Rückwärtslauf übersprungen
// statt den Streak zu brechen - zählt aber selbst nicht als +1. Bestehende Aufrufer ohne diesen
// Parameter sehen unverändertes Verhalten (Tag ohne Log bricht die Serie wie bisher).
export function getCurrentStreakDays(setLogs, now = new Date(), recoveryLogs = []) {
  const loggedDays = new Set(setLogs.map((log) => toLocalDateString(new Date(log.timestamp))));
  const protectedDays = new Set(
    recoveryLogs.filter((log) => log.paused_reason).map((log) => log.date),
  );

  const cursor = new Date(now);
  if (!loggedDays.has(toLocalDateString(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let streak = 0;
  let cursorDateStr = toLocalDateString(cursor);
  while (loggedDays.has(cursorDateStr) || protectedDays.has(cursorDateStr)) {
    if (loggedDays.has(cursorDateStr)) streak += 1;
    cursor.setDate(cursor.getDate() - 1);
    cursorDateStr = toLocalDateString(cursor);
  }
  return streak;
}

// Mockup-Brief 2026-08-28 Batch 2 Punkt 3: ehrliche Kommunikation statt Streak-Shaming bei einer
// langen, durchgehend geschützten Pause (z.B. medizinisch begründet) - die Zahl aus
// getCurrentStreakDays wird dabei NICHT auf 0 gerissen, die UI zeigt stattdessen einen eigenen
// "pausiert"-Zustand, sobald die letzten `thresholdDays` Kalendertage (inkl. heute) durchgehend
// als Pausentag markiert waren, ohne dass irgendwo dazwischen echtes Training stand.
export function isStreakPaused(recoveryLogs, now = new Date(), thresholdDays = 14) {
  const protectedDays = new Set(
    recoveryLogs.filter((log) => log.paused_reason).map((log) => log.date),
  );

  const cursor = new Date(now);
  for (let i = 0; i < thresholdDays; i++) {
    if (!protectedDays.has(toLocalDateString(cursor))) return false;
    cursor.setDate(cursor.getDate() - 1);
  }
  return true;
}
