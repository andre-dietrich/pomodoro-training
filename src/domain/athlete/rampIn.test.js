import { test } from "node:test";
import assert from "node:assert/strict";
import { getRampInPhase, applyRampIn } from "./rampIn.js";

test("getRampInPhase: Woche 1 -> 1 Satz, RIR 3-4 (§23)", () => {
  const phase = getRampInPhase({ trainingExperience: "none", trainingAgeWeeks: 1 });
  assert.deepEqual(phase, { active: true, week: 1, sets: 1, rirRange: [3, 4] });
});

test("getRampInPhase: Woche 2 -> 1 Satz, RIR 2-3 (§23)", () => {
  const phase = getRampInPhase({ trainingExperience: "beginner", trainingAgeWeeks: 2 });
  assert.deepEqual(phase, { active: true, week: 2, sets: 1, rirRange: [2, 3] });
});

test("getRampInPhase: Woche 3 -> 2 Sätze, RIR 2-3 (§23)", () => {
  const phase = getRampInPhase({ trainingExperience: "none", trainingAgeWeeks: 3 });
  assert.deepEqual(phase, { active: true, week: 3, sets: 2, rirRange: [2, 3] });
});

test("getRampInPhase: Woche 4+ -> keine Rampe mehr, Plan gilt (§23)", () => {
  const phase = getRampInPhase({ trainingExperience: "none", trainingAgeWeeks: 4 });
  assert.deepEqual(phase, { active: false, week: null, sets: null, rirRange: null });
});

test("getRampInPhase: trainingAgeWeeks 0 (noch keine Session) zählt wie Woche 1 (§23)", () => {
  const phase = getRampInPhase({ trainingExperience: "none", trainingAgeWeeks: 0 });
  assert.deepEqual(phase, { active: true, week: 1, sets: 1, rirRange: [3, 4] });
});

test("getRampInPhase: returning-Nutzer:innen bekommen keine Rampe (§23)", () => {
  const phase = getRampInPhase({ trainingExperience: "returning", trainingAgeWeeks: 1 });
  assert.deepEqual(phase, { active: false, week: null, sets: null, rirRange: null });
});

test("getRampInPhase: intermediate/advanced bekommen keine Rampe (§23)", () => {
  assert.equal(getRampInPhase({ trainingExperience: "intermediate", trainingAgeWeeks: 1 }).active, false);
  assert.equal(getRampInPhase({ trainingExperience: "advanced", trainingAgeWeeks: 1 }).active, false);
});

test("applyRampIn: aktive Rampe überschreibt Sätze/RIR, Wiederholungsbereich bleibt Plan (§23)", () => {
  const target = { repRange: [8, 12], rirRange: [1, 2] };
  const phase = { active: true, week: 1, sets: 1, rirRange: [3, 4] };
  const result = applyRampIn(target, 2, phase);
  assert.deepEqual(result, { repRange: [8, 12], rirRange: [3, 4], sets: 1 });
});

test("applyRampIn: inaktive Rampe lässt Ziel/Basissätze unverändert (§23)", () => {
  const target = { repRange: [8, 12], rirRange: [1, 2] };
  const phase = { active: false, week: null, sets: null, rirRange: null };
  const result = applyRampIn(target, 2, phase);
  assert.deepEqual(result, { repRange: [8, 12], rirRange: [1, 2], sets: 2 });
});
