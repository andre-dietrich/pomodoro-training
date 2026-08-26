import { roundToEquipmentStep } from "./baseline.js";

// §26: ramp-up only applies to load-bearing "Hauptübungen", not light/accessory work
// (§25 already gives those a shorter fixed rest instead, no ramp-up mentioned).
export const ACCESSORY_PATTERNS = ["shoulder_accessory", "core", "calf"];

// §26's "Beinübungen" case (squat-pattern AND hinge-pattern lower-body work — its own
// example only shows Kniebeuge, but RDL/hip thrust are the same kind of "Beinübung").
const LEG_PATTERNS = ["knee_dominant", "hip_hinge"];

// §26 bench example: 22 kg Arbeitsgewicht -> 12 kg (≈55%) x 8, then 18 kg (≈80%) x 3-5.
// CONVENTION, not an exact §26 spec value: it's read off a single example, and §18's own
// ramp-up example for the SAME exercise (18 kg -> 12 kg x6, 15 kg x5) works out to ≈67%/83%
// instead — the two README examples already disagree with each other. 55%/80% is a
// plausible default in between, not something to cite as "the §26 number".
const LOAD_RAMP_STEPS = [
  { percent: 0.55, reps: "8" },
  { percent: 0.8, reps: "3-5" },
];

// §26 leg example: "5-10 freie Kniebeugen" is a separate, easier prep movement (not the
// target exercise itself), then "3-5 leichte Wiederholungen der Zielübung" — light/reduced
// reps of the actual exercise, with explicitly NO percentage given in the spec, unlike the
// bench case. Do not attach a computed loadKg here.
const LEG_RAMP_STEPS = [
  { kind: "prep", prepKey: "airSquat", reps: "5-10" },
  { kind: "targetLight", reps: "3-5" },
];

// §26 bodyweight example (Klimmzug): "5 Scapular Pull-ups" is its own easier activation
// drill (not the target exercise), then "1-3 lockere Klimmzüge" is the target exercise
// itself, light.
const PULL_UP_RAMP_STEPS = [
  { kind: "prep", prepKey: "scapularPullUp", reps: "5" },
  { kind: "targetLight", reps: "1-3" },
];

// ASSUMPTION, not from §26: push_up has no ramp-up example of its own in the README. This
// reuses the pull_up bodyweight shape (generic prep reps, then light reps of the exercise
// itself) as a plausible default, not something derived from the spec.
const GENERIC_BODYWEIGHT_RAMP_STEPS = [
  { kind: "prep", prepKey: "lightPrep", reps: "5" },
  { kind: "targetLight", reps: "1-3" },
];

// Returns the 1-2 ramp-up sets (§26) to show before the working set, or [] if this
// exercise doesn't get one (accessory/isolation work, or no working weight yet to ramp to).
// Each step is one of:
//   { kind: "percentLoad", loadKg, reps }  - % of the exercise's own working weight
//   { kind: "prep", prepKey, reps }        - a separate, easier prep movement, bodyweight
//   { kind: "targetLight", reps }          - light/reduced reps of the target exercise itself
export function getRampUpSets(exercise, workingLoadKg, equipment) {
  if (ACCESSORY_PATTERNS.includes(exercise.movement_pattern)) return [];

  if (LEG_PATTERNS.includes(exercise.movement_pattern) && exercise.progression_type === "load") {
    return LEG_RAMP_STEPS;
  }

  if (exercise.progression_type === "load") {
    if (!workingLoadKg) return [];
    return LOAD_RAMP_STEPS.map(({ percent, reps }) => ({
      kind: "percentLoad",
      loadKg: roundToEquipmentStep(workingLoadKg * percent, equipment),
      reps,
    }));
  }

  if (exercise.progression_type === "bodyweight_ladder") {
    return exercise.movement_pattern === "vertical_pull" ? PULL_UP_RAMP_STEPS : GENERIC_BODYWEIGHT_RAMP_STEPS;
  }

  return [];
}
