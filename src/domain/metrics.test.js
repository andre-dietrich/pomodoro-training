import { test } from "node:test";
import assert from "node:assert/strict";
import {
  estimatedOneRepMax,
  estimatedOneRepMaxRirAdjusted,
  relativeStrength,
  volumeLoad,
  bmi,
  linearTrend,
  trendConfidence,
} from "./metrics.js";

test("e1RM: 2x20kg x 8 Wdh ≈ 50,7 kg (§37 Beispiel)", () => {
  const result = estimatedOneRepMax(40, 8);
  assert.ok(Math.abs(result - 50.6667) < 0.001, `got ${result}`);
});

test("Relative Kraft: e1RM 55 / Körpergewicht 80 = 0,6875 (§39 Beispiel)", () => {
  assert.equal(relativeStrength(55, 80), 0.6875);
});

test("Volume Load: 40kg x 8 Wdh = 320 (§36.2 Beispiel)", () => {
  assert.equal(volumeLoad(40, 8), 320);
});

test("BMI: 70kg / 1,75m -> 22,86", () => {
  const result = bmi(70, 175);
  assert.ok(Math.abs(result - 22.857142857142858) < 1e-9, `got ${result}`);
});

test("linearTrend: 5-Wochen-e1RM-Verlauf -> Steigung ≈ +0,72 kg/Woche (§92 Beispiel)", () => {
  const points = [
    { t: 0, value: 48.0 },
    { t: 1, value: 48.8 },
    { t: 2, value: 49.5 },
    { t: 3, value: 50.2 },
    { t: 4, value: 50.9 },
  ];
  const { slope } = linearTrend(points);
  assert.ok(Math.abs(slope - 0.72) < 0.001, `got ${slope}`);
});

test("trendConfidence: <4 Punkte -> LOW, 4-7 -> MEDIUM, >=8 -> HIGH (§52)", () => {
  assert.equal(trendConfidence(3), "LOW");
  assert.equal(trendConfidence(4), "MEDIUM");
  assert.equal(trendConfidence(7), "MEDIUM");
  assert.equal(trendConfidence(8), "HIGH");
});

test("estimatedOneRepMaxRirAdjusted: rir <= 3 nutzt die RIR-adjustierte Schätzung (§38)", () => {
  const result = estimatedOneRepMaxRirAdjusted(40, 8, 2);
  assert.ok(Math.abs(result - 40 * (1 + (8 + 2) / 30)) < 1e-9, `got ${result}`);
});

test("estimatedOneRepMaxRirAdjusted: rir > 3 fällt auf das normale e1RM zurück, RIR wird nicht in Wdh umgerechnet (§38)", () => {
  const result = estimatedOneRepMaxRirAdjusted(40, 8, 4);
  assert.equal(result, estimatedOneRepMax(40, 8));
});

test("trendConfidence mit scatterRatio: n>=8 und geringe Streuung (<=0,04) -> HIGH", () => {
  assert.equal(trendConfidence(9, 0.02), "HIGH");
});

test("trendConfidence mit scatterRatio: viele Punkte aber hohe Streuung -> MEDIUM", () => {
  assert.equal(trendConfidence(9, 0.1), "MEDIUM");
});

test("trendConfidence mit scatterRatio: zu wenige Punkte -> LOW unabhängig von der Streuung", () => {
  assert.equal(trendConfidence(3, 0), "LOW");
});

test("trendConfidence ohne scatterRatio bleibt unverändert", () => {
  assert.equal(trendConfidence(9), "HIGH");
});
