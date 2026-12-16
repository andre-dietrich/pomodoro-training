import { getDayType, generateDayPlan, distributeBlocksAcrossWindow } from "./planGenerator.js";
import { toLocalDateString as toDateStr } from "./date.js";

const DAY_WINDOW = { startTime: "08:00", endTime: "18:00" };

function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function applyScheduleOverrides(blocks, overrides) {
  return blocks.map((block) => {
    const override = overrides.find((o) => o.exercise_id === block.exercise_id);
    return override ? { ...block, scheduled_time: override.time } : block;
  });
}

// Tagestyp mit "Trotzdem trainieren"-Override (scheduleOverrides-Eintrag mit `day_type`) für Ruhetage.
export function resolveDayType(date, overrides) {
  const dateStr = toDateStr(date);
  return getDayType(date) ?? overrides.find((o) => o.date === dateStr && o.day_type)?.day_type ?? null;
}

// Extra-Training an einem Ruhetag: Gegenteil des letzten Trainingstags, damit A/B weiter abwechseln (§20).
export function extraDayTypeFor(date, overrides) {
  for (let i = 1; i <= 7; i++) {
    const dayType = resolveDayType(addDays(date, -i), overrides);
    if (dayType) return dayType === "A" ? "B" : "A";
  }
  return "A";
}

// One day's blocks via the generateDayPlan/distributeBlocksAcrossWindow/applyScheduleOverrides
// pipeline (Today's week strip/DaySheet use it for days other than today).
// `excludedIds` (optional) mirrors planStore.loadToday's exercise-availability exclusions, so a
// non-today day in Today's week strip counts the same blocks as today's own plan.
export function planForDate(date, equipment, overrides, excludedIds = []) {
  const dayType = resolveDayType(date, overrides);
  if (!dayType) return [];

  const plan = generateDayPlan({ dayType, equipment, excludedIds });
  const distributed = distributeBlocksAcrossWindow(plan.blocks, DAY_WINDOW);
  const dateStr = toDateStr(date);
  const overridesForDate = overrides.filter((o) => o.date === dateStr);
  return applyScheduleOverrides(distributed, overridesForDate);
}

export function getDailyAdherenceMap(sessions, equipment, { fromDate, toDate }) {
  const result = [];

  for (let d = new Date(fromDate); d <= toDate; d = addDays(d, 1)) {
    const dateStr = toDateStr(d);
    const dayType = getDayType(d);

    if (!dayType) {
      result.push({ date: dateStr, ratio: null });
      continue;
    }

    const planned = generateDayPlan({ dayType, equipment }).blocks.length;
    const completed = sessions.filter(
      (s) => s.date === dateStr && s.completed && s.day_type !== "calibration",
    ).length;
    result.push({ date: dateStr, ratio: planned > 0 ? completed / planned : null });
  }

  return result;
}
