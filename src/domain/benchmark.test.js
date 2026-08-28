import { test } from "node:test";
import assert from "node:assert/strict";
import { isBenchmarkDue, detectPlateau, detectDeloadNeeded, getDeloadReason, DELOAD_PARAMETERS } from "./benchmark.js";

test("isBenchmarkDue: fällig, wenn seit dem letzten Benchmark >= 28 Tage vergangen sind (§44)", () => {
  const benchmarks = [{ date: "2026-07-01" }];
  assert.equal(isBenchmarkDue(benchmarks, new Date("2026-07-29T00:00:00")), true);
});

test("isBenchmarkDue: noch nicht fällig innerhalb der 4 Wochen", () => {
  const benchmarks = [{ date: "2026-07-01" }];
  assert.equal(isBenchmarkDue(benchmarks, new Date("2026-07-20T00:00:00")), false);
});

test("isBenchmarkDue: nimmt den jüngsten Benchmark, wenn mehrere vorhanden sind", () => {
  const benchmarks = [{ date: "2026-06-01" }, { date: "2026-07-15" }];
  assert.equal(isBenchmarkDue(benchmarks, new Date("2026-07-20T00:00:00")), false);
});

const now = new Date("2026-08-24T00:00:00");

function point(daysAgo, value) {
  return { t: now.getTime() - daysAgo * 86400000, value };
}

test("detectPlateau: <1% e1RM-Änderung über 4 Wochen bei ausreichenden Daten und hoher Adherence -> PLATEAU_SUSPECTED (§53)", () => {
  const e1rmPoints = [point(28, 50.0), point(21, 50.1), point(14, 49.8), point(0, 50.2)];
  assert.equal(detectPlateau({ e1rmPoints, adherenceRatio: 0.85, now }), "PLATEAU_SUSPECTED");
});

test("detectPlateau: klarer positiver Trend -> kein Plateau", () => {
  const e1rmPoints = [point(28, 45.0), point(21, 47.0), point(14, 49.0), point(0, 52.0)];
  assert.equal(detectPlateau({ e1rmPoints, adherenceRatio: 0.85, now }), null);
});

test("detectPlateau: weniger als 4 Datenpunkte -> kein Urteil möglich", () => {
  const e1rmPoints = [point(28, 50.0), point(14, 50.0), point(0, 50.0)];
  assert.equal(detectPlateau({ e1rmPoints, adherenceRatio: 0.85, now }), null);
});

test("detectPlateau: Adherence unter 80% -> kein Plateau-Urteil (§53)", () => {
  const e1rmPoints = [point(28, 50.0), point(21, 50.1), point(14, 49.8), point(0, 50.2)];
  assert.equal(detectPlateau({ e1rmPoints, adherenceRatio: 0.5, now }), null);
});

function recoveryLog(daysAgo, { fatigue = 2, jointPain = 0, muscleSoreness = 0 } = {}) {
  const d = new Date(now.getTime() - daysAgo * 86400000);
  return {
    date: d.toISOString().slice(0, 10),
    general_fatigue_1_to_5: fatigue,
    joint_pain_0_to_10: jointPain,
    muscle_soreness_0_to_10: muscleSoreness,
  };
}

test("detectDeloadNeeded: fallende Leistung bei 2 Expositionen + anhaltende Müdigkeit -> DELOAD_RECOMMENDED (§55)", () => {
  const e1rmPoints = [point(14, 52.0), point(7, 50.0), point(0, 48.0)]; // fällt zweimal in Folge
  const recoveryLogs = [recoveryLog(2, { fatigue: 4 }), recoveryLog(1, { fatigue: 5 }), recoveryLog(0, { fatigue: 4 })];
  assert.equal(detectDeloadNeeded({ e1rmPoints, recoveryLogs }), "DELOAD_RECOMMENDED");
});

test("detectDeloadNeeded: fallende Leistung + starke Gelenkschmerzen -> DELOAD_RECOMMENDED", () => {
  const e1rmPoints = [point(14, 52.0), point(7, 50.0), point(0, 48.0)];
  const recoveryLogs = [recoveryLog(0, { fatigue: 2, jointPain: 8 })];
  assert.equal(detectDeloadNeeded({ e1rmPoints, recoveryLogs }), "DELOAD_RECOMMENDED");
});

test("detectDeloadNeeded: fallende Leistung + starke Muskelkater bei normalem Gelenkschmerz -> DELOAD_RECOMMENDED (§55 Bugfix)", () => {
  const e1rmPoints = [point(14, 52.0), point(7, 50.0), point(0, 48.0)];
  const recoveryLogs = [recoveryLog(0, { fatigue: 2, jointPain: 1, muscleSoreness: 8 })];
  assert.equal(detectDeloadNeeded({ e1rmPoints, recoveryLogs }), "DELOAD_RECOMMENDED");
});

test("detectDeloadNeeded: fallende Leistung ohne Erschöpfungs-/Schmerzsignal -> kein Deload", () => {
  const e1rmPoints = [point(14, 52.0), point(7, 50.0), point(0, 48.0)];
  const recoveryLogs = [recoveryLog(0, { fatigue: 2, jointPain: 1 })];
  assert.equal(detectDeloadNeeded({ e1rmPoints, recoveryLogs }), null);
});

test("detectDeloadNeeded: stabile/steigende Leistung -> kein Deload, selbst bei Müdigkeit", () => {
  const e1rmPoints = [point(14, 48.0), point(7, 50.0), point(0, 52.0)];
  const recoveryLogs = [recoveryLog(0, { fatigue: 5 })];
  assert.equal(detectDeloadNeeded({ e1rmPoints, recoveryLogs }), null);
});

test("DELOAD_PARAMETERS: Standard-Deload-Parameter (§55)", () => {
  assert.deepEqual(DELOAD_PARAMETERS, { setReductionPercent: 50, targetRir: 4, durationWeeks: 1 });
});

test("getDeloadReason: Müdigkeit ohne starke Gelenkschmerzen -> FATIGUE (§55)", () => {
  const e1rmPoints = [point(14, 52.0), point(7, 50.0), point(0, 48.0)];
  const recoveryLogs = [recoveryLog(0, { fatigue: 5, jointPain: 1 })];
  assert.equal(getDeloadReason({ e1rmPoints, recoveryLogs }), "FATIGUE");
});

test("getDeloadReason: starke Gelenkschmerzen -> JOINT_PAIN, auch ohne hohe Müdigkeit", () => {
  const e1rmPoints = [point(14, 52.0), point(7, 50.0), point(0, 48.0)];
  const recoveryLogs = [recoveryLog(0, { fatigue: 2, jointPain: 8 })];
  assert.equal(getDeloadReason({ e1rmPoints, recoveryLogs }), "JOINT_PAIN");
});

test("getDeloadReason: beide Signale gleichzeitig -> JOINT_PAIN hat Vorrang", () => {
  const e1rmPoints = [point(14, 52.0), point(7, 50.0), point(0, 48.0)];
  const recoveryLogs = [recoveryLog(0, { fatigue: 5, jointPain: 8 })];
  assert.equal(getDeloadReason({ e1rmPoints, recoveryLogs }), "JOINT_PAIN");
});

test("getDeloadReason: starker Muskelkater bei normalem Gelenkschmerz -> JOINT_PAIN, auch ohne hohe Müdigkeit (§55 Bugfix)", () => {
  const e1rmPoints = [point(14, 52.0), point(7, 50.0), point(0, 48.0)];
  const recoveryLogs = [recoveryLog(0, { fatigue: 2, jointPain: 1, muscleSoreness: 8 })];
  assert.equal(getDeloadReason({ e1rmPoints, recoveryLogs }), "JOINT_PAIN");
});

test("getDeloadReason: kein Deload-Signal -> null", () => {
  const e1rmPoints = [point(14, 48.0), point(7, 50.0), point(0, 52.0)];
  const recoveryLogs = [recoveryLog(0, { fatigue: 5 })];
  assert.equal(getDeloadReason({ e1rmPoints, recoveryLogs }), null);
});
