function isValidSet(set) {
  return set.technique === "good" && set.pain !== "significant";
}

function hasSignificantPain(exposure) {
  return exposure.sets.some((set) => set.pain === "significant");
}

// Per-set predicates behind the §28/§30 rules, exported so UI (e.g. SetLogger) can warn
// about a single set's values without duplicating the rule logic.
export function setQualifiesForProgression(set, rules) {
  return isValidSet(set) && set.reps >= rules.upperReps && set.rir >= rules.targetRir;
}

export function setNeedsLoadReduction(set, rules) {
  return set.reps < rules.lowerReps && set.rir < rules.targetRir;
}

function qualifiesForProgression(exposure, rules) {
  return exposure.sets.every((set) => setQualifiesForProgression(set, rules));
}

function needsLoadReduction(exposure, rules) {
  return exposure.sets.some((set) => setNeedsLoadReduction(set, rules));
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
