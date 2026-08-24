function isValidSet(set) {
  return set.technique === "good" && set.pain !== "significant";
}

function hasSignificantPain(exposure) {
  return exposure.sets.some((set) => set.pain === "significant");
}

function qualifiesForProgression(exposure, rules) {
  return exposure.sets.every(
    (set) => isValidSet(set) && set.reps >= rules.upperReps && set.rir >= rules.targetRir,
  );
}

function needsLoadReduction(exposure, rules) {
  return exposure.sets.some((set) => set.reps < rules.lowerReps && set.rir < rules.targetRir);
}

export function evaluateExercise(history, rules) {
  if (history.length === 0) {
    return { status: "TRAINING", progressionPending: false };
  }

  const latest = history[history.length - 1];

  if (hasSignificantPain(latest)) {
    return { status: "PAUSED_PAIN", progressionPending: false };
  }

  const previous = history.length > 1 ? history[history.length - 2] : null;
  const latestQualifies = qualifiesForProgression(latest, rules);
  const previousQualifies = previous ? qualifiesForProgression(previous, rules) : false;

  if (latestQualifies && previousQualifies) {
    return { status: "READY_TO_PROGRESS", progressionPending: false };
  }

  if (needsLoadReduction(latest, rules)) {
    return { status: "LOAD_REDUCTION_RECOMMENDED", progressionPending: false };
  }

  return { status: "TRAINING", progressionPending: latestQualifies };
}
