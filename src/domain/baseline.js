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

// §29/§30: "nearest" (default) is used for calibration ramp-up, where we're approximating a target
// weight, not guaranteeing a change from the current load. A confirmed progression/reduction
// (loadRecommendation.js) needs the opposite guarantee - the stepped result must actually differ
// from currentLoadKg, since rounding to nearest can silently land back on the same step (§29
// example: 20kg, 2kg increment, +3.75% -> 20.75kg -> Math.round lands on 20kg again). direction
// "up"/"down" uses ceil/floor and, if that still lands on currentLoadKg (e.g. increment_kg larger
// than the theoretical delta), bumps one more step in the requested direction.
export function roundToEquipmentStep(
  theoreticalKg,
  { minimum_kg_each, maximum_kg_each, increment_kg },
  direction = "nearest",
  currentLoadKg
) {
  let stepped;
  if (direction === "up") {
    stepped = Math.ceil(theoreticalKg / increment_kg) * increment_kg;
    if (currentLoadKg != null && stepped <= currentLoadKg) stepped += increment_kg;
  } else if (direction === "down") {
    stepped = Math.floor(theoreticalKg / increment_kg) * increment_kg;
    if (currentLoadKg != null && stepped >= currentLoadKg) stepped -= increment_kg;
  } else {
    stepped = Math.round(theoreticalKg / increment_kg) * increment_kg;
  }
  return Math.min(maximum_kg_each, Math.max(minimum_kg_each, stepped));
}

export function nextCalibrationLoad(currentLoadKg, attempt, equipment) {
  if (attempt.action === "ACCEPT") return currentLoadKg;

  const [minPercent, maxPercent] = attempt.percentRange;
  const midPercent = (minPercent + maxPercent) / 2;
  const factor = attempt.action === "INCREASE" ? 1 + midPercent / 100 : 1 - midPercent / 100;

  return roundToEquipmentStep(currentLoadKg * factor, equipment);
}
