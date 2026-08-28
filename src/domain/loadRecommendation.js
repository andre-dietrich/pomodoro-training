import { evaluateExercise } from "./progression.js";
import { roundToEquipmentStep } from "./baseline.js";

const LOWER_BODY_PATTERNS = ["knee_dominant", "hip_hinge", "calf"];

export function groupSetLogsIntoExposures(setLogs) {
  const bySession = new Map();
  for (const log of setLogs) {
    if (!bySession.has(log.session_id)) bySession.set(log.session_id, []);
    bySession.get(log.session_id).push(log);
  }

  return Array.from(bySession.entries())
    .map(([sessionId, logs]) => ({
      sessionId,
      timestamp: logs[0].timestamp,
      sets: logs.map((log) => ({
        reps: log.reps,
        rir: log.rir,
        technique: log.technique_score,
        pain: log.pain_score,
      })),
    }))
    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
}

// §17: exercises with progression_type "load" that have no logged set yet (e.g. goblet_squat,
// lateral_raise — load-based but outside the 5-exercise baseline calibration list) have no
// calibration history at all, so 0 kg is not a usable starting weight. Falls back to the smallest
// equipment step instead of a bodyweight-derived guess. Shared by TodayView and TrainingView so
// the displayed starting weight can't drift between the two screens.
export function resolveStartingLoadKg(lastLoadKg, progressionType, equipment) {
  if (lastLoadKg != null) return lastLoadKg;
  if (progressionType === "load") return equipment?.minimum_kg_each ?? 0;
  return 0;
}

function getLoadIncreasePercent(movementPattern) {
  return LOWER_BODY_PATTERNS.includes(movementPattern) ? [5, 10] : [2.5, 5];
}

const LOAD_REDUCTION_PERCENT = [5, 10];

function midpoint([min, max]) {
  return (min + max) / 2;
}

export function getRecommendedLoad({ setLogs, currentLoadKg, movementPattern, targetRules, equipment }) {
  const history = groupSetLogsIntoExposures(setLogs);
  const evaluation = evaluateExercise(history, targetRules);

  if (evaluation.status === "READY_TO_PROGRESS") {
    const percent = midpoint(getLoadIncreasePercent(movementPattern));
    // §29: a confirmed progression must strictly increase the load - "up" guarantees that even
    // when nearest-rounding would land back on the current step.
    return {
      status: evaluation.status,
      loadKg: roundToEquipmentStep(currentLoadKg * (1 + percent / 100), equipment, "up", currentLoadKg),
    };
  }

  if (evaluation.status === "LOAD_REDUCTION_RECOMMENDED") {
    const percent = midpoint(LOAD_REDUCTION_PERCENT);
    // §30: a confirmed reduction must strictly decrease the load - "down" mirrors the "up" guarantee.
    return {
      status: evaluation.status,
      loadKg: roundToEquipmentStep(currentLoadKg * (1 - percent / 100), equipment, "down", currentLoadKg),
    };
  }

  return { status: evaluation.status, loadKg: currentLoadKg };
}
