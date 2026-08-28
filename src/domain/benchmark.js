import { toLocalDateString } from "./date.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const BENCHMARK_INTERVAL_DAYS = 28;
const PLATEAU_WINDOW_DAYS = 28;
const PLATEAU_MIN_POINTS = 4;
const PLATEAU_MAX_CHANGE_PERCENT = 1;
const PLATEAU_MIN_ADHERENCE = 0.8;
const DELOAD_MIN_DECLINE_STREAK = 2;
const DELOAD_FATIGUE_THRESHOLD = 4;
const DELOAD_JOINT_PAIN_THRESHOLD = 7;
const DELOAD_MUSCLE_SORENESS_THRESHOLD = 7;

export const DELOAD_PARAMETERS = { setReductionPercent: 50, targetRir: 4, durationWeeks: 1 };

export function isBenchmarkDue(benchmarks, today, intervalDays = BENCHMARK_INTERVAL_DAYS) {
  if (benchmarks.length === 0) return false;

  const lastDate = benchmarks.map((b) => b.date).sort().at(-1);
  const todayStr = toLocalDateString(today);
  const daysSince = (new Date(todayStr).getTime() - new Date(lastDate).getTime()) / DAY_MS;
  return daysSince >= intervalDays;
}

export function detectPlateau({ e1rmPoints, adherenceRatio, now }) {
  if (adherenceRatio == null || adherenceRatio < PLATEAU_MIN_ADHERENCE) return null;

  const windowStart = now.getTime() - PLATEAU_WINDOW_DAYS * DAY_MS;
  const recent = e1rmPoints.filter((p) => p.t >= windowStart).sort((a, b) => a.t - b.t);
  if (recent.length < PLATEAU_MIN_POINTS) return null;

  const first = recent[0];
  const last = recent[recent.length - 1];
  const percentChange = Math.abs(((last.value - first.value) / first.value) * 100);

  return percentChange < PLATEAU_MAX_CHANGE_PERCENT ? "PLATEAU_SUSPECTED" : null;
}

function hasConsecutiveDecline(points, streakLength) {
  const sorted = [...points].sort((a, b) => a.t - b.t);
  if (sorted.length < streakLength + 1) return false;

  const last = sorted.slice(-(streakLength + 1));
  for (let i = 1; i < last.length; i++) {
    if (last[i].value >= last[i - 1].value) return false;
  }
  return true;
}

function analyzeDeloadSignal({ e1rmPoints, recoveryLogs }) {
  const declining = hasConsecutiveDecline(e1rmPoints, DELOAD_MIN_DECLINE_STREAK);
  const recent = recoveryLogs.slice(-3);
  const avgFatigue = recent.length
    ? recent.reduce((sum, l) => sum + l.general_fatigue_1_to_5, 0) / recent.length
    : 0;
  // §55: "starke Muskel-/Gelenkbeschwerden" - joint pain and muscle soreness are equally valid
  // triggers at the same threshold (README gives no separate value for soreness). Both map to the
  // same "JOINT_PAIN" reason below since the existing UI text (deload.textJointPain) already reads
  // "Muskel-/Gelenkbeschwerden" / "muscle/joint discomfort", covering both signals.
  const highJointPain =
    recent.some((l) => l.joint_pain_0_to_10 >= DELOAD_JOINT_PAIN_THRESHOLD) ||
    recent.some((l) => l.muscle_soreness_0_to_10 >= DELOAD_MUSCLE_SORENESS_THRESHOLD);
  return { declining, avgFatigue, highJointPain };
}

export function detectDeloadNeeded({ e1rmPoints, recoveryLogs }) {
  const { declining, avgFatigue, highJointPain } = analyzeDeloadSignal({ e1rmPoints, recoveryLogs });
  if (!declining) return null;
  return avgFatigue >= DELOAD_FATIGUE_THRESHOLD || highJointPain ? "DELOAD_RECOMMENDED" : null;
}

// §55: which signal actually triggered the recommendation, for user-facing messaging.
// Joint pain/muscle soreness is treated as the more specific/urgent cause when both apply at once.
export function getDeloadReason({ e1rmPoints, recoveryLogs }) {
  const { declining, avgFatigue, highJointPain } = analyzeDeloadSignal({ e1rmPoints, recoveryLogs });
  if (!declining) return null;
  if (highJointPain) return "JOINT_PAIN";
  if (avgFatigue >= DELOAD_FATIGUE_THRESHOLD) return "FATIGUE";
  return null;
}
