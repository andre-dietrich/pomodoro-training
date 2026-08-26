import { test } from "node:test";
import assert from "node:assert/strict";
import { getRampUpSets } from "./warmup.js";

const EQUIPMENT = { minimum_kg_each: 2, maximum_kg_each: 30, increment_kg: 1 };

test("getRampUpSets: schwere Hauptübung (Oberkörper) bekommt 2 %-basierte Ramp-up-Sätze (§26 Bank-Beispiel)", () => {
  const exercise = { movement_pattern: "horizontal_push", progression_type: "load" };
  const sets = getRampUpSets(exercise, 22, EQUIPMENT);
  assert.deepEqual(sets, [
    { kind: "percentLoad", loadKg: 12, reps: "8" },
    { kind: "percentLoad", loadKg: 18, reps: "3-5" },
  ]);
});

test("getRampUpSets: Beinübung (knee_dominant/hip_hinge) bekommt das Kniebeugen-Schema, kein %-Schema (§26)", () => {
  const squat = { movement_pattern: "knee_dominant", progression_type: "load" };
  const hinge = { movement_pattern: "hip_hinge", progression_type: "load" };
  const expected = [
    { kind: "prep", prepKey: "airSquat", reps: "5-10" },
    { kind: "targetLight", reps: "3-5" },
  ];
  assert.deepEqual(getRampUpSets(squat, 40, EQUIPMENT), expected);
  assert.deepEqual(getRampUpSets(hinge, 40, EQUIPMENT), expected);
  // Kein Arbeitsgewicht nötig, da hier nichts hochgerechnet wird.
  assert.deepEqual(getRampUpSets(squat, 0, EQUIPMENT), expected);
});

test("getRampUpSets: Klimmzug bekommt Scapular-Pull-up-Vorbereitung, nicht einfach 5x Klimmzug (§26)", () => {
  const exercise = { movement_pattern: "vertical_pull", progression_type: "bodyweight_ladder" };
  const sets = getRampUpSets(exercise, 0, EQUIPMENT);
  assert.deepEqual(sets, [
    { kind: "prep", prepKey: "scapularPullUp", reps: "5" },
    { kind: "targetLight", reps: "1-3" },
  ]);
});

test("getRampUpSets: Liegestütz hat kein §26-Beispiel, bekommt generisches Bodyweight-Schema als Annahme", () => {
  const exercise = { movement_pattern: "horizontal_push", progression_type: "bodyweight_ladder" };
  const sets = getRampUpSets(exercise, 0, EQUIPMENT);
  assert.deepEqual(sets, [
    { kind: "prep", prepKey: "lightPrep", reps: "5" },
    { kind: "targetLight", reps: "1-3" },
  ]);
});

test("getRampUpSets: accessory/Isolationsübungen (shoulder_accessory/core/calf) bekommen kein Ramp-up (§25/§26)", () => {
  assert.deepEqual(getRampUpSets({ movement_pattern: "shoulder_accessory", progression_type: "load" }, 10, EQUIPMENT), []);
  assert.deepEqual(getRampUpSets({ movement_pattern: "core", progression_type: "bodyweight_ladder" }, 0, EQUIPMENT), []);
  assert.deepEqual(getRampUpSets({ movement_pattern: "calf", progression_type: "bodyweight_ladder" }, 0, EQUIPMENT), []);
});

test("getRampUpSets: ohne bekanntes Arbeitsgewicht (0/null) gibt es beim %-Schema kein Ramp-up", () => {
  const exercise = { movement_pattern: "horizontal_push", progression_type: "load" };
  assert.deepEqual(getRampUpSets(exercise, 0, EQUIPMENT), []);
  assert.deepEqual(getRampUpSets(exercise, null, EQUIPMENT), []);
});
