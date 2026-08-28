import { test } from "node:test";
import assert from "node:assert/strict";
import {
  interpretPushupBaseline,
  interpretPullupBaseline,
  evaluateCalibrationAttempt,
  roundToEquipmentStep,
  nextCalibrationLoad,
} from "./baseline.js";

test("Push-up-Baseline: <8 -> leichtere Variante (§13)", () => {
  assert.equal(interpretPushupBaseline(7), "EASIER_VARIANT");
});

test("Push-up-Baseline: 8-15 -> geeignete Trainingsvariante (§13)", () => {
  assert.equal(interpretPushupBaseline(8), "SUITABLE");
  assert.equal(interpretPushupBaseline(15), "SUITABLE");
});

test("Push-up-Baseline: >15 -> schwierigere Variante/Zusatzgewicht (§13)", () => {
  assert.equal(interpretPushupBaseline(16), "HARDER_VARIANT_OR_LOAD");
});

test("Pull-up-Baseline: 0-2 -> assistierte Variante (§14)", () => {
  assert.equal(interpretPullupBaseline(0), "ASSISTED_VARIANT");
  assert.equal(interpretPullupBaseline(2), "ASSISTED_VARIANT");
});

test("Pull-up-Baseline: 3-5 -> Körpergewicht, niedrige Wiederholungen (§14)", () => {
  assert.equal(interpretPullupBaseline(3), "BODYWEIGHT_LOW_REPS");
  assert.equal(interpretPullupBaseline(5), "BODYWEIGHT_LOW_REPS");
});

test("Pull-up-Baseline: 6-10 -> Körpergewicht, gute Basis (§14)", () => {
  assert.equal(interpretPullupBaseline(6), "BODYWEIGHT");
  assert.equal(interpretPullupBaseline(10), "BODYWEIGHT");
});

test("Pull-up-Baseline: >10 -> Zusatzgewicht testen (§14)", () => {
  assert.equal(interpretPullupBaseline(11), "ADDITIONAL_LOAD");
});

test("Kalibrierung: <6 saubere Wdh -> Last reduzieren 10-20% (§17)", () => {
  const result = evaluateCalibrationAttempt({ reps: 4, rir: 0 });
  assert.equal(result.action, "REDUCE");
  assert.deepEqual(result.percentRange, [10, 20]);
});

test("Kalibrierung: RIR <= 1 -> Last reduzieren 5-10% (§17)", () => {
  const result = evaluateCalibrationAttempt({ reps: 8, rir: 1 });
  assert.equal(result.action, "REDUCE");
  assert.deepEqual(result.percentRange, [5, 10]);
});

test("Kalibrierung: RIR 2-3 -> Last akzeptieren (§17, §18 Beispiel)", () => {
  const result = evaluateCalibrationAttempt({ reps: 8, rir: 2 });
  assert.equal(result.action, "ACCEPT");
});

test("Kalibrierung: RIR 4-5 -> Last erhöhen 10-15% (§17)", () => {
  const result = evaluateCalibrationAttempt({ reps: 8, rir: 5 });
  assert.equal(result.action, "INCREASE");
  assert.deepEqual(result.percentRange, [10, 15]);
});

test("Kalibrierung: RIR >= 6 -> Last erhöhen 15-25% (§17)", () => {
  const result = evaluateCalibrationAttempt({ reps: 8, rir: 6 });
  assert.equal(result.action, "INCREASE");
  assert.deepEqual(result.percentRange, [15, 25]);
});

test("roundToEquipmentStep: rundet auf die nächste verfügbare Hantelstufe (§29 Beispiel)", () => {
  const equipment = { minimum_kg_each: 2, maximum_kg_each: 30, increment_kg: 1 };
  assert.equal(roundToEquipmentStep(20.7, equipment), 21);
});

test("roundToEquipmentStep: begrenzt auf die verfügbare Maximalstufe", () => {
  const equipment = { minimum_kg_each: 2, maximum_kg_each: 30, increment_kg: 1 };
  assert.equal(roundToEquipmentStep(35, equipment), 30);
});

test("roundToEquipmentStep: begrenzt auf die verfügbare Minimalstufe", () => {
  const equipment = { minimum_kg_each: 2, maximum_kg_each: 30, increment_kg: 1 };
  assert.equal(roundToEquipmentStep(0.5, equipment), 2);
});

test("nextCalibrationLoad: Ramp-up-Beispiel Bankdrücken (§18)", () => {
  // 18 kg x 8 @ RIR2 -> akzeptiert, keine weitere Anpassung nötig
  const equipment = { minimum_kg_each: 2, maximum_kg_each: 30, increment_kg: 1 };
  const attempt = evaluateCalibrationAttempt({ reps: 8, rir: 2 });
  assert.equal(nextCalibrationLoad(18, attempt, equipment), 18);
});

test("nextCalibrationLoad: erhöht die Last um die Range-Mitte und rundet auf Hantelstufe", () => {
  const equipment = { minimum_kg_each: 2, maximum_kg_each: 30, increment_kg: 1 };
  const attempt = evaluateCalibrationAttempt({ reps: 8, rir: 6 }); // +15 bis 25 %, Mitte 20%
  assert.equal(nextCalibrationLoad(20, attempt, equipment), 24);
});

test("roundToEquipmentStep: direction 'up' rundet auf und garantiert eine Stufe ueber currentLoadKg, auch wenn nearest gleich bliebe (§29 Bugfix)", () => {
  const equipment = { minimum_kg_each: 2, maximum_kg_each: 30, increment_kg: 2 };
  // 20.75 -> Math.round(20.75/2)*2 = 20 (Bug); direction "up" muss > 20 liefern
  assert.equal(roundToEquipmentStep(20.75, equipment, "up", 20), 22);
});

test("roundToEquipmentStep: direction 'down' rundet ab und garantiert eine Stufe unter currentLoadKg (§30 Bugfix)", () => {
  const equipment = { minimum_kg_each: 2, maximum_kg_each: 30, increment_kg: 2 };
  assert.equal(roundToEquipmentStep(19.5, equipment, "down", 20), 18);
});

test("roundToEquipmentStep: direction 'up' schlaegt eine weitere Stufe drauf, falls ceil trotzdem auf currentLoadKg landet", () => {
  const equipment = { minimum_kg_each: 2, maximum_kg_each: 30, increment_kg: 2 };
  // theoretischer Wert liegt bereits exakt auf einer Stufe gleich currentLoadKg -> ceil aendert nichts, Sicherheitsnetz greift
  assert.equal(roundToEquipmentStep(20, equipment, "up", 20), 22);
});
