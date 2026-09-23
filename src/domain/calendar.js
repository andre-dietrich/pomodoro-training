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

// Exported (not just used internally by buildWeekEvents) so CalendarView's day-edit modal (Batch 11)
// can list a single day's blocks without re-implementing the generateDayPlan/distributeBlocksAcrossWindow/
// applyScheduleOverrides pipeline.
// `excludedIds` (optional) mirrors planStore.loadToday's exercise-availability exclusions, so a
// non-today day in Today's week strip counts the same blocks as today's own plan.
export function planForDate(date, equipment, overrides, excludedIds = []) {
  const dayType = getDayType(date);
  if (!dayType) return [];

  const plan = generateDayPlan({ dayType, equipment, excludedIds });
  const distributed = distributeBlocksAcrossWindow(plan.blocks, DAY_WINDOW);
  const dateStr = toDateStr(date);
  const overridesForDate = overrides.filter((o) => o.date === dateStr);
  return applyScheduleOverrides(distributed, overridesForDate);
}

export function buildWeekEvents({ weekStart, equipment, overrides, sessions }) {
  const events = [];

  for (let i = 0; i < 7; i++) {
    const date = addDays(weekStart, i);
    const dateStr = toDateStr(date);
    const blocks = planForDate(date, equipment, overrides);

    for (const block of blocks) {
      const completed = sessions.some(
        (s) => s.date === dateStr && s.exercise_id === block.exercise_id && s.completed,
      );
      events.push({
        id: `${dateStr}_${block.exercise_id}`,
        date: dateStr,
        time: block.scheduled_time,
        exercise_id: block.exercise_id,
        substituted: block.substituted,
        completed,
      });
    }
  }

  return events;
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
