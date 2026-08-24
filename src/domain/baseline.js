export function interpretPushupBaseline(reps) {
  if (reps < 8) return "EASIER_VARIANT";
  if (reps <= 15) return "SUITABLE";
  return "HARDER_VARIANT_OR_LOAD";
}

export function interpretPullupBaseline(reps) {
  if (reps <= 2) return "ASSISTED_VARIANT";
  if (reps <= 5) return "BODYWEIGHT_LOW_REPS";
  if (reps <= 10) return "BODYWEIGHT";
  return "ADDITIONAL_LOAD";
}

const CALIBRATION_TARGET_REPS = 8;
const CALIBRATION_MIN_CLEAN_REPS = 6;

export function evaluateCalibrationAttempt({ reps, rir }) {
  if (reps < CALIBRATION_MIN_CLEAN_REPS) {
    return { action: "REDUCE", percentRange: [10, 20] };
  }
  if (rir <= 1) {
    return { action: "REDUCE", percentRange: [5, 10] };
  }
  if (rir <= 3) {
    return { action: "ACCEPT" };
  }
  if (rir <= 5) {
    return { action: "INCREASE", percentRange: [10, 15] };
  }
  return { action: "INCREASE", percentRange: [15, 25] };
}

export const CALIBRATION_TARGET = { reps: CALIBRATION_TARGET_REPS };

export function roundToEquipmentStep(theoreticalKg, { minimum_kg_each, maximum_kg_each, increment_kg }) {
  const stepped = Math.round(theoreticalKg / increment_kg) * increment_kg;
  return Math.min(maximum_kg_each, Math.max(minimum_kg_each, stepped));
}

export function nextCalibrationLoad(currentLoadKg, attempt, equipment) {
  if (attempt.action === "ACCEPT") return currentLoadKg;

  const [minPercent, maxPercent] = attempt.percentRange;
  const midPercent = (minPercent + maxPercent) / 2;
  const factor = attempt.action === "INCREASE" ? 1 + midPercent / 100 : 1 - midPercent / 100;

  return roundToEquipmentStep(currentLoadKg * factor, equipment);
}
