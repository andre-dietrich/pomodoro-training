import { test } from "node:test";
import assert from "node:assert/strict";
import { EXERCISES } from "./exercises.js";
import { defaultVariation, getPose } from "./exercisePoses.js";
import de from "../i18n/exercises.de.json" with { type: "json" };
import en from "../i18n/exercises.en.json" with { type: "json" };

test("Every variation has a start, a different target, direction arrows and translated cues", () => {
  for (const exercise of EXERCISES) {
    for (const variation of exercise.variations) {
      const key = exercise.id + "/" + variation.id;
      const start = getPose(exercise, variation, false);
      const target = getPose(exercise, variation, true);
      assert.equal(start.box, target.box, key);
      assert.notDeepEqual(start.parts, target.parts, key);
      assert.ok(target.arrows.length, key);
      for (const locale of [de, en]) {
        const entry = locale[exercise.id];
        for (const phase of ["start", "target", "return"]) {
          const cue = entry.variations?.[variation.id]?.[phase] ?? entry.guide[phase];
          assert.ok(cue.trim(), key + "/" + phase);
        }
      }
    }
  }
});

test("Library and assessment default to the unassisted pull-up and floor push-up", () => {
  const find = (id) => EXERCISES.find((ex) => ex.id === id);
  assert.equal(defaultVariation(find("pull_up")).id, "pronated");
  assert.equal(defaultVariation(find("push_up")).id, "standard");
});

test("Only the single-leg hinge lifts a foot, both dumbbells stay in the bilateral exercise", () => {
  for (const id of ["single_leg_romanian_deadlift", "dumbbell_romanian_deadlift"]) {
    const exercise = EXERCISES.find((ex) => ex.id === id);
    const legs = (target) => getPose(exercise, undefined, target).parts.filter((p) => p.type === "leg");
    const start = legs(false);
    const lifted = legs(true).filter((part, i) => part.foot[1] < start[i].foot[1]);
    const weights = getPose(exercise, undefined, true).parts.filter((p) => p.grip === "disc");
    assert.equal(lifted.length, exercise.unilateral ? 1 : 0);
    assert.equal(weights.length, exercise.equipment_required.includes("dumbbells") ? 2 : 0);
  }
});
