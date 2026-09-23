import { test } from "node:test";
import assert from "node:assert/strict";
import { getReadiness, applyReadiness } from "./readiness.js";

const now = new Date("2026-09-23T08:00:00");

function log(date, overrides = {}) {
  return {
    date,
    sleep_quality_1_to_5: 4,
    general_fatigue_1_to_5: 2,
    muscle_soreness_0_to_10: 2,
    joint_pain_0_to_10: 0,
    motivation_1_to_5: 4,
    ...overrides,
  };
}

test("getReadiness: kein Log heute -> UNKNOWN", () => {
  const readiness = getReadiness({ recoveryLogs: [log("2026-09-22")], now });
  assert.equal(readiness.score, "UNKNOWN");
  assert.equal(readiness.todayLogged, false);
  assert.deepEqual(readiness.reasons, []);
});

test("getReadiness: kein Log überhaupt -> UNKNOWN", () => {
  const readiness = getReadiness({ recoveryLogs: [], now });
  assert.equal(readiness.score, "UNKNOWN");
  assert.equal(readiness.todayLogged, false);
});

test("getReadiness: schlechter Schlaf + hohe Ermüdung heute -> LOW (§105)", () => {
  const readiness = getReadiness({
    recoveryLogs: [log("2026-09-23", { sleep_quality_1_to_5: 2, general_fatigue_1_to_5: 4 })],
    now,
  });
  assert.equal(readiness.score, "LOW");
  assert.equal(readiness.todayLogged, true);
  assert.ok(readiness.reasons.includes("readiness.reason.poorSleepFatigue"));
});

test("getReadiness: Muskelkater >=7 heute -> LOW (Schwelle wie Deload)", () => {
  const readiness = getReadiness({
    recoveryLogs: [log("2026-09-23", { muscle_soreness_0_to_10: 7 })],
    now,
  });
  assert.equal(readiness.score, "LOW");
  assert.ok(readiness.reasons.includes("readiness.reason.soreness"));
});

test("getReadiness: Gelenkschmerz >=5 heute -> LOW (§56)", () => {
  const readiness = getReadiness({
    recoveryLogs: [log("2026-09-23", { joint_pain_0_to_10: 5 })],
    now,
  });
  assert.equal(readiness.score, "LOW");
  assert.ok(readiness.reasons.includes("readiness.reason.jointPain"));
});

test("getReadiness: Ermüdung >=4 an 2 von 3 letzten Logs -> LOW (§54)", () => {
  const readiness = getReadiness({
    recoveryLogs: [
      log("2026-09-21", { general_fatigue_1_to_5: 4 }),
      log("2026-09-22", { general_fatigue_1_to_5: 2 }),
      log("2026-09-23", { general_fatigue_1_to_5: 4 }),
    ],
    now,
  });
  assert.equal(readiness.score, "LOW");
  assert.ok(readiness.reasons.includes("readiness.reason.fatigueTrend"));
});

test("getReadiness: nur 1 von 3 letzten Logs mit hoher Ermüdung -> kein Trend-Grund (§54)", () => {
  const readiness = getReadiness({
    recoveryLogs: [
      log("2026-09-21", { general_fatigue_1_to_5: 2 }),
      log("2026-09-22", { general_fatigue_1_to_5: 2 }),
      log("2026-09-23", { general_fatigue_1_to_5: 4 }),
    ],
    now,
  });
  assert.equal(readiness.score, "NORMAL");
  assert.deepEqual(readiness.reasons, []);
});

test("getReadiness: gute Werte -> NORMAL, niemals HIGH (§105)", () => {
  const readiness = getReadiness({ recoveryLogs: [log("2026-09-23")], now });
  assert.equal(readiness.score, "NORMAL");
  assert.equal(readiness.todayLogged, true);
  assert.deepEqual(readiness.reasons, []);
});

test("getReadiness: zukünftige Logs (Datum > heute) zählen nicht zu den letzten 3", () => {
  const readiness = getReadiness({
    recoveryLogs: [
      log("2026-09-24", { general_fatigue_1_to_5: 5 }), // Zukunft, ignorieren
      log("2026-09-23", { general_fatigue_1_to_5: 2 }),
    ],
    now,
  });
  assert.equal(readiness.score, "NORMAL");
});

test("applyReadiness: LOW erhöht RIR-Bereich um 1 (Cap 4), reduziert Sätze um 1 (Floor 1), Pause +30 (Cap 180)", () => {
  const prescription = { repRange: [8, 12], rirRange: [1, 2], sets: 2, restSeconds: 90 };
  const readiness = { score: "LOW", todayLogged: true, reasons: ["readiness.reason.jointPain"] };
  const result = applyReadiness(prescription, readiness);
  assert.deepEqual(result, {
    repRange: [8, 12],
    rirRange: [2, 3],
    sets: 1,
    restSeconds: 120,
    reasons: ["readiness.reason.jointPain"],
  });
});

test("applyReadiness: Cap/Floor greifen bei bereits hohen/niedrigen Werten", () => {
  const prescription = { repRange: [8, 12], rirRange: [3, 4], sets: 1, restSeconds: 170, reasons: ["existing"] };
  const readiness = { score: "LOW", todayLogged: true, reasons: ["readiness.reason.soreness"] };
  const result = applyReadiness(prescription, readiness);
  assert.deepEqual(result.rirRange, [4, 4]);
  assert.equal(result.sets, 1);
  assert.equal(result.restSeconds, 180);
  assert.deepEqual(result.reasons, ["existing", "readiness.reason.soreness"]);
});

test("applyReadiness: NORMAL/UNKNOWN ändern die Vorgabe nicht", () => {
  const prescription = { repRange: [8, 12], rirRange: [1, 2], sets: 2, restSeconds: 90 };
  const normal = applyReadiness(prescription, { score: "NORMAL", todayLogged: true, reasons: [] });
  const unknown = applyReadiness(prescription, { score: "UNKNOWN", todayLogged: false, reasons: [] });
  assert.deepEqual(normal, prescription);
  assert.deepEqual(unknown, prescription);
  assert.notEqual(normal, prescription); // neues Objekt, keine Mutation
});
