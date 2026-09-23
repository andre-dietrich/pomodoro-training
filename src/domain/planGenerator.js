import { EXERCISES } from "../data/exercises.js";
import { getAvailableExercises } from "./exerciseFilter.js";
import { DELOAD_PARAMETERS } from "./benchmark.js";

const DAY_TYPE_BY_WEEKDAY = {
  0: null, // Sonntag
  1: "A", // Montag
  2: "B", // Dienstag
  3: "A", // Mittwoch
  4: "B", // Donnerstag
  5: "A", // Freitag
  6: null, // Samstag
};

export function getDayType(date) {
  return DAY_TYPE_BY_WEEKDAY[date.getDay()] ?? null;
}

// Default working sets per micro-workout block before any §55 deload reduction - shared by
// TodayView.vue (target-reps preview) and TrainingView.vue (actual set count).
export const BASE_SETS_PER_BLOCK = 2;

const DAY_A_EXERCISE_IDS = [
  "dumbbell_bench_press",
  "pull_up",
  "bulgarian_split_squat",
  "dumbbell_row",
  "dumbbell_romanian_deadlift",
  "dumbbell_shoulder_press",
];

const DAY_B_EXERCISE_IDS = [
  "push_up",
  "pull_up",
  "goblet_squat",
  "dumbbell_row",
  "single_leg_romanian_deadlift",
  "lateral_raise",
];

function exerciseById(id) {
  return EXERCISES.find((e) => e.id === id);
}

function findSubstitute(exercise, availableExercises) {
  return availableExercises.find(
    (candidate) => candidate.id !== exercise.id && candidate.movement_pattern === exercise.movement_pattern,
  );
}

export function generateDayPlan({ dayType, equipment, excludedIds = [] }) {
  const exerciseIds = dayType === "A" ? DAY_A_EXERCISE_IDS : DAY_B_EXERCISE_IDS;
  const availableExercises = getAvailableExercises(EXERCISES, equipment, excludedIds);
  const availableIds = new Set(availableExercises.map((e) => e.id));

  const blocks = exerciseIds
    .map((id) => {
      if (availableIds.has(id)) return { exercise_id: id, substituted: false };

      const substitute = findSubstitute(exerciseById(id), availableExercises);
      return substitute ? { exercise_id: substitute.id, substituted: true } : null;
    })
    .filter(Boolean);

  return { dayType, blocks };
}

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function toHHMM(minutes) {
  const h = Math.floor(minutes / 60)
    .toString()
    .padStart(2, "0");
  const m = Math.round(minutes % 60)
    .toString()
    .padStart(2, "0");
  return `${h}:${m}`;
}

export function getNextBlock(blocks, completedExerciseIds) {
  return blocks.find((block) => !completedExerciseIds.includes(block.exercise_id)) ?? null;
}

export function getTargetForExercise(exercise, dayType, deloadActive = false) {
  const target = dayType === "A"
    ? { repRange: exercise.rep_range_strength, rirRange: exercise.default_rir_strength }
    : { repRange: exercise.rep_range_volume, rirRange: exercise.default_rir_volume };

  // §55: during a deload, RIR target is fixed at ~4 regardless of the normal rep-range RIR.
  if (!deloadActive) return target;
  return { ...target, rirRange: [DELOAD_PARAMETERS.targetRir, DELOAD_PARAMETERS.targetRir] };
}

// §55: deload reduces working sets by DELOAD_PARAMETERS.setReductionPercent, floor at 1 set.
export function getSetsPerBlock(baseSets, deloadActive) {
  if (!deloadActive) return baseSets;
  return Math.max(1, Math.round(baseSets * (1 - DELOAD_PARAMETERS.setReductionPercent / 100)));
}

export function distributeBlocksAcrossWindow(blocks, { startTime, endTime }) {
  const start = toMinutes(startTime);
  const end = toMinutes(endTime);
  const step = blocks.length > 1 ? (end - start) / (blocks.length - 1) : 0;

  return blocks.map((block, i) => ({
    ...block,
    scheduled_time: toHHMM(start + step * i),
  }));
}
