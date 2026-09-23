import { test } from "node:test";
import assert from "node:assert/strict";
import { getRampUpSets, getWarmupPlan, ACCESSORY_PATTERNS } from "./warmup.js";
import { EXERCISES } from "../data/exercises.js";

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

// §104 ab hier: getWarmupPlan erweitert getRampUpSets um Tier-Scoring (Kontext/Athletenmodell).
// Kontexte, die für alle 13 EXERCISES-Klassen denselben Score/Tier erzeugen (der lowerBody-Bonus
// für knee_dominant/hip_hinge verschiebt den Score um höchstens 1 und bleibt trotzdem in
// derselben Tier-Schwelle, siehe Kommentare unten).
const MINIMAL_CONTEXT = { setsLoggedToday: 5, localHour: 14, minutesSinceLastSet: 10 }; // Score -2 oder -1 (Beine) -> <= -1
const STANDARD_CONTEXT = { setsLoggedToday: 5, localHour: 14 }; // Score 0 oder 1 (Beine) -> 0-1
const EXTENDED_CONTEXT = { setsLoggedToday: 0, localHour: 8 }; // Score 2 oder 3 (Beine) -> >= 2

test("getWarmupPlan: ohne Athletenmodell/Kontext bleibt Tier STANDARD wie bisher (§104)", () => {
  const exercise = { movement_pattern: "horizontal_push", progression_type: "load" };
  const plan = getWarmupPlan({ exercise, workingLoadKg: 22, equipment: EQUIPMENT });
  assert.equal(plan.tier, "STANDARD");
  assert.deepEqual(plan.steps, getRampUpSets(exercise, 22, EQUIPMENT));
});

test("getWarmupPlan: erster Block des Tages + vor 10 Uhr ergibt Score 2 -> EXTENDED (§104/§98 Test 8)", () => {
  const exercise = { movement_pattern: "horizontal_push", progression_type: "load" };
  const plan = getWarmupPlan({
    exercise,
    workingLoadKg: 22,
    equipment: EQUIPMENT,
    context: { setsLoggedToday: 0, localHour: 8 },
  });
  assert.equal(plan.tier, "EXTENDED");
  assert.ok(plan.estimatedSeconds <= 60);
  assert.deepEqual(plan.reasons, ["training.warmup.reason.firstBlock", "training.warmup.reason.morning"]);
});

test("getWarmupPlan: Satz vor 30 Minuten (<=60 min) senkt den Score um 2 -> MINIMAL (§104)", () => {
  const exercise = { movement_pattern: "horizontal_push", progression_type: "load" };
  const plan = getWarmupPlan({
    exercise,
    workingLoadKg: 22,
    equipment: EQUIPMENT,
    context: { setsLoggedToday: 3, localHour: 14, minutesSinceLastSet: 30 },
  });
  assert.equal(plan.tier, "MINIMAL");
  assert.deepEqual(plan.reasons, ["training.warmup.reason.alreadyWarm"]);
  assert.deepEqual(plan.steps, [{ kind: "percentLoad", loadKg: 18, reps: "3" }]);
});

test("getWarmupPlan: dasselbe Bewegungsmuster vor <=90 Minuten senkt den Score ebenfalls um 2 (§104)", () => {
  const exercise = { movement_pattern: "horizontal_push", progression_type: "load" };
  const plan = getWarmupPlan({
    exercise,
    workingLoadKg: 22,
    equipment: EQUIPMENT,
    context: { setsLoggedToday: 3, localHour: 14, minutesSinceLastSetSamePattern: 90 },
  });
  assert.equal(plan.tier, "MINIMAL");
});

test("getWarmupPlan: Tagesform LOW haelt das Tier mindestens auf STANDARD (§104/§105)", () => {
  const exercise = { movement_pattern: "horizontal_push", progression_type: "load" };
  const athlete = { readiness: { score: "LOW" } };
  const plan = getWarmupPlan({
    exercise,
    workingLoadKg: 22,
    equipment: EQUIPMENT,
    athlete,
    context: { setsLoggedToday: 3, localHour: 14, minutesSinceLastSet: 30 }, // waere sonst MINIMAL
  });
  assert.equal(plan.tier, "STANDARD");
  assert.ok(plan.reasons.includes("training.warmup.reason.readinessLow"));
});

test("getWarmupPlan: Schmerz moderate/severe in der letzten Exposition dieser Uebung haelt mindestens STANDARD (§104)", () => {
  const exercise = { movement_pattern: "horizontal_push", progression_type: "load" };
  for (const painScore of ["moderate", "severe"]) {
    const plan = getWarmupPlan({
      exercise,
      workingLoadKg: 22,
      equipment: EQUIPMENT,
      context: { setsLoggedToday: 3, localHour: 14, minutesSinceLastSet: 30, lastPainScore: painScore }, // waere sonst MINIMAL
    });
    assert.equal(plan.tier, "STANDARD");
    assert.ok(plan.reasons.includes("training.warmup.reason.painRecent"));
  }
});

test("getWarmupPlan: mildes/kein Schmerz-Signal floort das Tier nicht (§104)", () => {
  const exercise = { movement_pattern: "horizontal_push", progression_type: "load" };
  for (const painScore of ["none", "mild"]) {
    const plan = getWarmupPlan({
      exercise,
      workingLoadKg: 22,
      equipment: EQUIPMENT,
      context: { setsLoggedToday: 3, localHour: 14, minutesSinceLastSet: 30, lastPainScore: painScore },
    });
    assert.equal(plan.tier, "MINIMAL");
  }
});

test("getWarmupPlan: aktiver Deload erzwingt STANDARD unabhaengig vom Score (§104/§98 Test 9/§105)", () => {
  const exercise = { movement_pattern: "horizontal_push", progression_type: "load" };
  const plan = getWarmupPlan({
    exercise,
    workingLoadKg: 22,
    equipment: EQUIPMENT,
    context: { setsLoggedToday: 0, localHour: 8, deloadActive: true }, // waere sonst EXTENDED (Score 2)
  });
  assert.equal(plan.tier, "STANDARD");
  assert.deepEqual(plan.reasons, ["training.warmup.reason.deload"]);
});

test("getWarmupPlan: Lastuebung (Oberkoerper) hat auf MINIMAL genau eine Stufe (§104)", () => {
  const exercise = { movement_pattern: "horizontal_push", progression_type: "load" };
  const plan = getWarmupPlan({ exercise, workingLoadKg: 22, equipment: EQUIPMENT, context: MINIMAL_CONTEXT });
  assert.equal(plan.tier, "MINIMAL");
  assert.equal(plan.steps.length, 1);
  assert.deepEqual(plan.steps, [{ kind: "percentLoad", loadKg: 18, reps: "3" }]);
});

test("getWarmupPlan: Lastuebung EXTENDED (Oberkoerper) hat 3 %-Stufen (§104)", () => {
  const exercise = { movement_pattern: "horizontal_push", progression_type: "load" };
  const plan = getWarmupPlan({ exercise, workingLoadKg: 22, equipment: EQUIPMENT, context: EXTENDED_CONTEXT });
  assert.equal(plan.tier, "EXTENDED");
  assert.deepEqual(plan.steps, [
    { kind: "percentLoad", loadKg: 9, reps: "5" },
    { kind: "percentLoad", loadKg: 13, reps: "3" },
    { kind: "percentLoad", loadKg: 18, reps: "2" },
  ]);
});

test("getWarmupPlan: Lastuebung ohne Arbeitsgewicht bleibt auf jedem Tier ohne Ramp-up (§104)", () => {
  const exercise = { movement_pattern: "horizontal_push", progression_type: "load" };
  for (const context of [MINIMAL_CONTEXT, STANDARD_CONTEXT, EXTENDED_CONTEXT]) {
    assert.deepEqual(getWarmupPlan({ exercise, workingLoadKg: 0, equipment: EQUIPMENT, context }).steps, []);
  }
});

test("getWarmupPlan: Beinuebung EXTENDED enthaelt die 75%-Stufe nur mit bekanntem Arbeitsgewicht (§104)", () => {
  const exercise = { movement_pattern: "knee_dominant", progression_type: "load" };
  const withLoad = getWarmupPlan({ exercise, workingLoadKg: 40, equipment: EQUIPMENT, context: EXTENDED_CONTEXT });
  assert.equal(withLoad.tier, "EXTENDED");
  assert.deepEqual(withLoad.steps, [
    { kind: "prep", prepKey: "airSquat", reps: "5-10" },
    { kind: "targetLight", reps: "3-5" },
    { kind: "percentLoad", loadKg: 30, reps: "2" },
  ]);

  const withoutLoad = getWarmupPlan({ exercise, workingLoadKg: 0, equipment: EQUIPMENT, context: EXTENDED_CONTEXT });
  assert.deepEqual(withoutLoad.steps, [
    { kind: "prep", prepKey: "airSquat", reps: "5-10" },
    { kind: "targetLight", reps: "3-5" },
  ]);
});

test("getWarmupPlan: Accessory-Uebungen bleiben auf jedem Tier ohne Warm-up (§104/§26)", () => {
  const exercise = { movement_pattern: "core", progression_type: "bodyweight_ladder" };
  for (const context of [MINIMAL_CONTEXT, STANDARD_CONTEXT, EXTENDED_CONTEXT]) {
    const plan = getWarmupPlan({ exercise, workingLoadKg: 0, equipment: EQUIPMENT, context });
    assert.deepEqual(plan.steps, []);
    assert.equal(plan.estimatedSeconds, 0);
  }
});

test("getWarmupPlan: geschaetzte Sekunden bleiben auf jedem Tier fuer alle EXERCISES <= 60 s (§25/§104)", () => {
  for (const exercise of EXERCISES) {
    for (const context of [MINIMAL_CONTEXT, STANDARD_CONTEXT, EXTENDED_CONTEXT]) {
      const plan = getWarmupPlan({ exercise, workingLoadKg: 40, equipment: EQUIPMENT, context });
      assert.ok(
        plan.estimatedSeconds <= 60,
        `${exercise.id} ${plan.tier}: ${plan.estimatedSeconds}s > 60s`,
      );
      if (ACCESSORY_PATTERNS.includes(exercise.movement_pattern)) {
        assert.deepEqual(plan.steps, []);
      }
    }
  }
});
