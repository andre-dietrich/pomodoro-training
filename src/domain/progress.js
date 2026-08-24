import { estimatedOneRepMax } from "./metrics.js";
import { getDayType, generateDayPlan } from "./planGenerator.js";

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
