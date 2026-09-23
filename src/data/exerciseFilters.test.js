import { test } from "node:test";
import assert from "node:assert/strict";
import { EXERCISES } from "./exercises.js";
import {
  getEquipmentTags,
  getBodyRegion,
  BODY_REGIONS,
  getMovementCategory,
  MOVEMENT_CATEGORIES,
  getDifficultyTone,
  getSimilarExercises,
} from "./exerciseFilters.js";

function byId(id) {
  return EXERCISES.find((e) => e.id === id);
}

test("getBodyRegion maps primary muscle to a known region for every exercise", () => {
  for (const exercise of EXERCISES) {
    const region = getBodyRegion(exercise);
    assert.ok(BODY_REGIONS.includes(region), `${exercise.id} -> ${region}`);
  }
});

test("getBodyRegion picks the region from the first primary muscle", () => {
  assert.equal(getBodyRegion(byId("dumbbell_bench_press")), "chest");
  assert.equal(getBodyRegion(byId("pull_up")), "back");
  assert.equal(getBodyRegion(byId("goblet_squat")), "legs");
  assert.equal(getBodyRegion(byId("dumbbell_shoulder_press")), "shoulders");
  assert.equal(getBodyRegion(byId("hanging_knee_raise")), "core");
});

test("getEquipmentTags falls back to 'none' for equipment-free exercises", () => {
  assert.deepEqual(getEquipmentTags(byId("push_up")), ["none"]);
  assert.deepEqual(getEquipmentTags(byId("dumbbell_row")), ["dumbbells", "bench"]);
});

// Mockup-Brief 2026-08-28, Batch 13 (Seite 6): 5 Bewegungs-Kategorie-Tabs statt der 6
// Muskelregionen oben - andere Taxonomie (movement_pattern statt primary_muscles).
test("getMovementCategory maps every exercise's movement_pattern to one of the 5 Seite-6-Tabs", () => {
  for (const exercise of EXERCISES) {
    const category = getMovementCategory(exercise);
    assert.ok(MOVEMENT_CATEGORIES.includes(category), `${exercise.id} -> ${category}`);
  }
});

test("getMovementCategory: push/pull/legs/hip/core Zuordnung an Beispielen", () => {
  assert.equal(getMovementCategory(byId("dumbbell_bench_press")), "push");
  assert.equal(getMovementCategory(byId("pull_up")), "pull");
  assert.equal(getMovementCategory(byId("goblet_squat")), "legs");
  assert.equal(getMovementCategory(byId("single_leg_calf_raise")), "legs");
  assert.equal(getMovementCategory(byId("dumbbell_romanian_deadlift")), "hip");
  assert.equal(getMovementCategory(byId("hanging_knee_raise")), "core");
});

test("getDifficultyTone maps beginner/intermediate/advanced to success/warning/danger", () => {
  assert.equal(getDifficultyTone("beginner"), "success");
  assert.equal(getDifficultyTone("intermediate"), "warning");
  assert.equal(getDifficultyTone("advanced"), "danger");
});

// Nutzer-Entscheidung 2026-08-28 ("Ähnliche Übungen anzeigen"): keine Trainingslogik, reine
// UI-Bequemlichkeit über movement_pattern/primary_muscles.
test("getSimilarExercises ranks the closest movement-pattern/muscle match first, excludes itself", () => {
  const similar = getSimilarExercises(byId("dumbbell_bench_press"), EXERCISES);
  assert.ok(!similar.some((e) => e.id === "dumbbell_bench_press"));
  assert.equal(similar[0].id, "push_up");
});

test("getSimilarExercises returns at most `limit` entries", () => {
  const similar = getSimilarExercises(byId("dumbbell_bench_press"), EXERCISES, 1);
  assert.equal(similar.length, 1);
});
