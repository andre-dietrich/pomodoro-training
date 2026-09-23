import { roundToEquipmentStep } from "./baseline.js";

// §26: ramp-up only applies to load-bearing "Hauptübungen", not light/accessory work
// (§25 already gives those a shorter fixed rest instead, no ramp-up mentioned).
export const ACCESSORY_PATTERNS = ["shoulder_accessory", "core", "calf"];

// §26's "Beinübungen" case (squat-pattern AND hinge-pattern lower-body work — its own
// example only shows Kniebeuge, but RDL/hip thrust are the same kind of "Beinübung"). Also used
// by §104's tier score (+1 for knee_dominant/hip_hinge).
const LEG_PATTERNS = ["knee_dominant", "hip_hinge"];

// §26 bench example: 22 kg Arbeitsgewicht -> 12 kg (≈55%) x 8, then 18 kg (≈80%) x 3-5.
// CONVENTION, not an exact §26 spec value: it's read off a single example, and §18's own
// ramp-up example for the SAME exercise (18 kg -> 12 kg x6, 15 kg x5) works out to ≈67%/83%
// instead — the two README examples already disagree with each other. 55%/80% is a
// plausible default in between, not something to cite as "the §26 number". This is also §104's
// STANDARD tier for load/upper-body exercises (the "heute" column of its table).
const LOAD_STANDARD_STEPS = [
  { percent: 0.55, reps: "8" },
  { percent: 0.8, reps: "3-5" },
];

// §104: MINIMAL keeps exactly one %-based step (also doubles as a technique/load check — the
// README calls this out explicitly, "bleibt immer mindestens eine Stufe erhalten").
const LOAD_MINIMAL_STEPS = [{ percent: 0.8, reps: "3" }];

// §104: EXTENDED adds a third, lighter step ahead of the two STANDARD ones.
const LOAD_EXTENDED_STEPS = [
  { percent: 0.4, reps: "5" },
  { percent: 0.6, reps: "3" },
  { percent: 0.8, reps: "2" },
];

// §26 leg example: "5-10 freie Kniebeugen" is a separate, easier prep movement (not the
// target exercise itself), then "3-5 leichte Wiederholungen der Zielübung" — light/reduced
// reps of the actual exercise, with explicitly NO percentage given in the spec, unlike the
// bench case. Do not attach a computed loadKg here. This is §104's STANDARD tier for leg
// exercises.
const LEG_STANDARD_STEPS = [
  { kind: "prep", prepKey: "airSquat", reps: "5-10" },
  { kind: "targetLight", reps: "3-5" },
];

// §104: MINIMAL drops the airSquat prep, keeping only a light target-exercise set.
const LEG_MINIMAL_STEPS = [{ kind: "targetLight", reps: "3-5" }];

// §26 bodyweight example (Klimmzug): "5 Scapular Pull-ups" is its own easier activation
// drill (not the target exercise), then "1-3 lockere Klimmzüge" is the target exercise
// itself, light. This is §104's STANDARD tier for pull-ups.
const PULL_UP_STANDARD_STEPS = [
  { kind: "prep", prepKey: "scapularPullUp", reps: "5" },
  { kind: "targetLight", reps: "1-3" },
];

// §104: MINIMAL drops the scapular-pull-up prep, keeping only a light target-exercise set.
const PULL_UP_MINIMAL_STEPS = [{ kind: "targetLight", reps: "1-3" }];

// §104: EXTENDED does more prep reps and slightly more target-exercise reps.
const PULL_UP_EXTENDED_STEPS = [
  { kind: "prep", prepKey: "scapularPullUp", reps: "8" },
  { kind: "targetLight", reps: "2-3" },
];

// ASSUMPTION, not from §26: push_up has no ramp-up example of its own in the README. This
// reuses the pull_up bodyweight shape (generic prep reps, then light reps of the exercise
// itself) as a plausible default, not something derived from the spec. This is §104's STANDARD
// tier for "sonstige Körpergewichtsübung".
const GENERIC_BODYWEIGHT_STANDARD_STEPS = [
  { kind: "prep", prepKey: "lightPrep", reps: "5" },
  { kind: "targetLight", reps: "1-3" },
];

const GENERIC_BODYWEIGHT_MINIMAL_STEPS = [{ kind: "targetLight", reps: "1-3" }];

const GENERIC_BODYWEIGHT_EXTENDED_STEPS = [
  { kind: "prep", prepKey: "lightPrep", reps: "8" },
  { kind: "targetLight", reps: "2-3" },
];

const TIER_RANK = { MINIMAL: 0, STANDARD: 1, EXTENDED: 2 };

function tierFromScore(score) {
  if (score <= -1) return "MINIMAL";
  if (score >= 2) return "EXTENDED";
  return "STANDARD";
}

// §104 Tier-Score: additive Score aus Tageskontext + Athletenmodell, dann Tier-Schwellen, dann
// zwei Untergrenzen (Tagesform/Schmerz -> mindestens STANDARD; Deload -> immer STANDARD,
// unabhängig vom Score). `athlete` kann `null` sein (z. B. während der Baseline, §104 "Ohne
// Athletenmodell verhält sich das Warm-up wie bisher") und `context` leer — beides zusammen
// ergibt Score 0 -> STANDARD, identisch zum bisherigen Verhalten.
function computeTier({ exercise, athlete, context }) {
  const reasons = [];
  let score = 0;

  if (context.setsLoggedToday === 0) {
    score += 1;
    reasons.push("training.warmup.reason.firstBlock");
  }
  if (context.localHour != null && context.localHour < 10) {
    score += 1;
    reasons.push("training.warmup.reason.morning");
  }
  const age = athlete?.static?.age;
  if (age != null && age >= 50) {
    score += 1;
    reasons.push("training.warmup.reason.age");
  }
  if (LEG_PATTERNS.includes(exercise.movement_pattern)) {
    score += 1;
    reasons.push("training.warmup.reason.lowerBody");
  }
  const patternLevel = athlete?.strength?.byPattern?.[exercise.movement_pattern]?.level;
  if (patternLevel === "intermediate" || patternLevel === "advanced") {
    score += 1;
    reasons.push("training.warmup.reason.heavyRelativeLoad");
  }
  const recentlyWarm =
    (context.minutesSinceLastSet != null && context.minutesSinceLastSet <= 60) ||
    (context.minutesSinceLastSetSamePattern != null && context.minutesSinceLastSetSamePattern <= 90);
  if (recentlyWarm) {
    score -= 2;
    reasons.push("training.warmup.reason.alreadyWarm");
  }

  let tier = tierFromScore(score);

  const readinessLow = athlete?.readiness?.score === "LOW";
  const painRecent = context.lastPainScore === "moderate" || context.lastPainScore === "severe";
  if (readinessLow) reasons.push("training.warmup.reason.readinessLow");
  if (painRecent) reasons.push("training.warmup.reason.painRecent");
  if ((readinessLow || painRecent) && TIER_RANK[tier] < TIER_RANK.STANDARD) {
    tier = "STANDARD";
  }

  // §105 Vorrangreihenfolge: Deload überschreibt Rampe/Tagesform vollständig, nicht nur als
  // Untergrenze — daher eigene, von den obigen Gründen unabhängige Reason-Liste.
  if (context.deloadActive) {
    return { tier: "STANDARD", reasons: ["training.warmup.reason.deload"] };
  }

  return { tier, reasons };
}

function percentLoadSteps(steps, workingLoadKg, equipment) {
  return steps.map(({ percent, reps }) => ({
    kind: "percentLoad",
    loadKg: roundToEquipmentStep(workingLoadKg * percent, equipment),
    reps,
  }));
}

function loadUpperSteps(tier, workingLoadKg, equipment) {
  if (!workingLoadKg) return [];
  const table = { MINIMAL: LOAD_MINIMAL_STEPS, STANDARD: LOAD_STANDARD_STEPS, EXTENDED: LOAD_EXTENDED_STEPS };
  return percentLoadSteps(table[tier], workingLoadKg, equipment);
}

function legSteps(tier, workingLoadKg, equipment) {
  if (tier === "MINIMAL") return LEG_MINIMAL_STEPS;
  if (tier === "STANDARD") return LEG_STANDARD_STEPS;
  // EXTENDED: the 75 % step needs a known working load to compute from (§104).
  const extra = workingLoadKg ? percentLoadSteps([{ percent: 0.75, reps: "2" }], workingLoadKg, equipment) : [];
  return [...LEG_STANDARD_STEPS, ...extra];
}

function pullUpSteps(tier) {
  if (tier === "MINIMAL") return PULL_UP_MINIMAL_STEPS;
  if (tier === "EXTENDED") return PULL_UP_EXTENDED_STEPS;
  return PULL_UP_STANDARD_STEPS;
}

function genericBodyweightSteps(tier) {
  if (tier === "MINIMAL") return GENERIC_BODYWEIGHT_MINIMAL_STEPS;
  if (tier === "EXTENDED") return GENERIC_BODYWEIGHT_EXTENDED_STEPS;
  return GENERIC_BODYWEIGHT_STANDARD_STEPS;
}

function getStepsForTier(exercise, tier, workingLoadKg, equipment) {
  if (ACCESSORY_PATTERNS.includes(exercise.movement_pattern)) return [];

  if (LEG_PATTERNS.includes(exercise.movement_pattern) && exercise.progression_type === "load") {
    return legSteps(tier, workingLoadKg, equipment);
  }

  if (exercise.progression_type === "load") {
    return loadUpperSteps(tier, workingLoadKg, equipment);
  }

  if (exercise.progression_type === "bodyweight_ladder") {
    return exercise.movement_pattern === "vertical_pull" ? pullUpSteps(tier) : genericBodyweightSteps(tier);
  }

  return [];
}

// §104 Zeitbudget: "geschätzte Sekunden = 2,5 s je Wiederholung + 8 s je Satzwechsel". Wdh-Bereiche
// wie "3-5" zählen mit ihrer Obergrenze (Worst Case fürs Budget).
function repsUpperBound(reps) {
  const parts = String(reps).split("-");
  return Number(parts[parts.length - 1]);
}

function estimateSeconds(steps) {
  if (steps.length === 0) return 0;
  const repsSeconds = steps.reduce((sum, step) => sum + repsUpperBound(step.reps) * 2.5, 0);
  return repsSeconds + 8 * (steps.length - 1);
}

// §104: kontextabhängiges Warm-up. Ohne Athletenmodell/Kontext (z. B. während der Baseline)
// verhält es sich exakt wie das bisherige feste §26-Ramp-up (Score 0 -> STANDARD).
//   exercise         - Übung (movement_pattern/progression_type)
//   workingLoadKg     - aktuelles Arbeitsgewicht (je Hand), falls bekannt
//   equipment         - Hantel-Equipment-Config für roundToEquipmentStep
//   athlete           - AthleteProfile oder null (§103)
//   context           - { setsLoggedToday, localHour, minutesSinceLastSet,
//                         minutesSinceLastSetSamePattern, lastPainScore, deloadActive }
// Returns { steps, tier, reasons, estimatedSeconds }.
export function getWarmupPlan({ exercise, workingLoadKg, equipment, athlete = null, context = {} }) {
  const { tier, reasons } = computeTier({ exercise, athlete, context });
  const steps = getStepsForTier(exercise, tier, workingLoadKg, equipment);
  return { steps, tier, reasons, estimatedSeconds: estimateSeconds(steps) };
}

// Returns the 1-3 ramp-up sets (§26/§104) to show before the working set, or [] if this
// exercise doesn't get one (accessory/isolation work, or no working weight yet to ramp to).
// Each step is one of:
//   { kind: "percentLoad", loadKg, reps }  - % of the exercise's own working weight
//   { kind: "prep", prepKey, reps }        - a separate, easier prep movement, bodyweight
//   { kind: "targetLight", reps }          - light/reduced reps of the target exercise itself
// Kept as the fixed, context-free default (STANDARD tier) for callers that don't need §104's
// adaptive tiering.
export function getRampUpSets(exercise, workingLoadKg, equipment) {
  return getWarmupPlan({ exercise, workingLoadKg, equipment }).steps;
}
