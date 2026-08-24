import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateExercise } from "./progression.js";

const STRENGTH_RULES = { lowerReps: 5, upperReps: 8, targetRir: 2 };

function exposure(sets) {
  return {
    sets: sets.map(([reps, rir, technique = "good", pain = "none"]) => ({
      reps,
      rir,
      technique,
      pain,
    })),
  };
}

test("normale Progression: zwei bestätigte Expositionen -> READY_TO_PROGRESS (§98 Test 1)", () => {
  const history = [
    exposure([
      [8, 2],
      [8, 2],
    ]),
    exposure([
      [8, 2],
      [8, 3],
    ]),
  ];
  const result = evaluateExercise(history, STRENGTH_RULES);
  assert.equal(result.status, "READY_TO_PROGRESS");
});

test("nur eine gute Session -> TRAINING mit vorgemerkter Progression (§98 Test 2)", () => {
  const history = [
    exposure([
      [8, 2],
      [8, 2],
    ]),
  ];
  const result = evaluateExercise(history, STRENGTH_RULES);
  assert.equal(result.status, "TRAINING");
  assert.equal(result.progressionPending, true);
});

test("Gewicht zu schwer -> LOAD_REDUCTION_RECOMMENDED (§98 Test 3)", () => {
  const history = [
    exposure([
      [3, 0],
      [3, 0],
    ]),
  ];
  const result = evaluateExercise(history, STRENGTH_RULES);
  assert.equal(result.status, "LOAD_REDUCTION_RECOMMENDED");
});

test("schlechte Technik -> keine Progression (§98 Test 4)", () => {
  const history = [
    exposure([
      [8, 2, "failed"],
      [8, 2, "failed"],
    ]),
  ];
  const result = evaluateExercise(history, STRENGTH_RULES);
  assert.equal(result.status, "TRAINING");
  assert.equal(result.progressionPending, false);
});

test("Schmerz -> PAUSED_PAIN (§98 Test 5)", () => {
  const history = [
    exposure([
      [8, 2, "good", "significant"],
      [8, 2, "good", "significant"],
    ]),
  ];
  const result = evaluateExercise(history, STRENGTH_RULES);
  assert.equal(result.status, "PAUSED_PAIN");
});
