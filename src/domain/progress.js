import { estimatedOneRepMax, linearTrend } from "./metrics.js";
import { getDayType, generateDayPlan } from "./planGenerator.js";
import { detectDeloadNeeded, getDeloadReason, DELOAD_PARAMETERS } from "./benchmark.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

export function getPersonalRecords(setLogs) {
  const records = {};

  for (const log of setLogs) {
    if (!records[log.exercise_id]) {
      records[log.exercise_id] = { maxLoadKg: null, maxReps: 0, maxE1RM: null };
    }
    const record = records[log.exercise_id];

    record.maxReps = Math.max(record.maxReps, log.reps);

    // Ein e1RM/Höchstgewicht ohne echte externe Last ist bedeutungslos (§40/§41) -
    // z.B. Klimmzüge/Liegestütze mit 0kg Zusatzgewicht bekommen kein Schein-e1RM.
    if (log.load_each_kg) {
      record.maxLoadKg = Math.max(record.maxLoadKg ?? 0, log.load_each_kg);
      record.maxE1RM = Math.max(record.maxE1RM ?? 0, estimatedOneRepMax(log.load_each_kg, log.reps));
    }
  }

  return records;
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
