import { test } from "node:test";
import assert from "node:assert/strict";
import { SAFETY_CHECK_QUESTIONS, evaluateSafetyCheck } from "./safetyCheck.js";

test("keine Einschränkungen angegeben -> CLEARED", () => {
  const answers = Object.fromEntries(SAFETY_CHECK_QUESTIONS.map((q) => [q.id, false]));
  assert.equal(evaluateSafetyCheck(answers), "CLEARED");
});

test("eine einzelne Angabe (z.B. ungeklärte Brustschmerzen) -> MEDICAL_CLEARANCE_REQUIRED (§5)", () => {
  const answers = Object.fromEntries(SAFETY_CHECK_QUESTIONS.map((q) => [q.id, false]));
  answers.unexplainedChestPain = true;
  assert.equal(evaluateSafetyCheck(answers), "MEDICAL_CLEARANCE_REQUIRED");
});

test("fehlende Antwort wird als noch nicht abgeklärt behandelt -> MEDICAL_CLEARANCE_REQUIRED", () => {
  assert.equal(evaluateSafetyCheck({}), "MEDICAL_CLEARANCE_REQUIRED");
});
