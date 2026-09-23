import { test } from "node:test";
import assert from "node:assert/strict";
import { getBodyState } from "./bodyState.js";
import { getRollingAverage } from "../bodyData.js";
import { toLocalDateString } from "../date.js";

const now = new Date("2026-09-23T08:00:00");

function measurement(date, body_mass_kg) {
  return { date, body_mass_kg };
}

test("getBodyState: Messung schlägt Benchmark und Profil (Quellen-Vorrang §103)", () => {
  const state = getBodyState({
    profile: { body_mass_kg: 80, height_cm: 180 },
    bodyMeasurements: [measurement("2026-09-20", 78.5)],
    benchmarks: [{ date: "2026-09-22", body_mass_kg: 79 }],
    now,
  });
  assert.equal(state.massKg, 78.5);
  assert.equal(state.massSource, "measurement");
  assert.equal(state.massAsOf, "2026-09-20");
});

test("getBodyState: ohne Messung schlägt Benchmark das Profil (Quellen-Vorrang §103)", () => {
  const state = getBodyState({
    profile: { body_mass_kg: 80, height_cm: 180 },
    bodyMeasurements: [],
    benchmarks: [{ date: "2026-09-22", body_mass_kg: 79 }],
    now,
  });
  assert.equal(state.massKg, 79);
  assert.equal(state.massSource, "benchmark");
  assert.equal(state.massAsOf, "2026-09-22");
});

test("getBodyState: ohne Messung/Benchmark fällt auf den Profilwert zurück (Quellen-Vorrang §103)", () => {
  const state = getBodyState({
    profile: { body_mass_kg: 80, height_cm: 180 },
    bodyMeasurements: [],
    benchmarks: [],
    now,
  });
  assert.equal(state.massKg, 80);
  assert.equal(state.massSource, "profile");
  assert.equal(state.massAsOf, "2026-09-23");
  assert.equal(state.massStaleDays, 0);
});

test("getBodyState: 7-Tage-Mittelwert des Körpergewichts (§70)", () => {
  const state = getBodyState({
    profile: null,
    bodyMeasurements: [
      measurement("2026-09-19", 82.0),
      measurement("2026-09-21", 81.6),
      measurement("2026-09-23", 81.4),
    ],
    benchmarks: [],
    now,
  });
  assert.ok(Math.abs(state.mass7dAvgKg - (82.0 + 81.6 + 81.4) / 3) < 0.001);
});

test("getBodyState: massStaleDays zählt ganze Kalendertage seit der letzten Messung", () => {
  const state = getBodyState({
    profile: null,
    bodyMeasurements: [measurement("2026-09-18", 82.0)],
    benchmarks: [],
    now,
  });
  assert.equal(state.massAsOf, "2026-09-18");
  assert.equal(state.massStaleDays, 5);
});

test("getBodyState: Trend ist null unter 4 Messpunkten (§50)", () => {
  const state = getBodyState({
    profile: null,
    bodyMeasurements: [measurement("2026-09-01", 82), measurement("2026-09-10", 81), measurement("2026-09-20", 80)],
    benchmarks: [],
    now,
  });
  assert.equal(state.trendKgPerWeek, null);
});

test("getBodyState: Trend in kg/Woche ab 4 Messpunkten innerhalb 28 Tage (§50)", () => {
  const state = getBodyState({
    profile: null,
    bodyMeasurements: [
      measurement("2026-09-02", 84.0),
      measurement("2026-09-09", 83.3),
      measurement("2026-09-16", 82.6),
      measurement("2026-09-23", 81.9),
    ],
    benchmarks: [],
    now,
  });
  assert.ok(Math.abs(state.trendKgPerWeek - -0.7) < 0.01, `got ${state.trendKgPerWeek}`);
});

test("getBodyState: Messpunkte außerhalb der letzten 28 Tage zählen nicht für den Trend (§50)", () => {
  const state = getBodyState({
    profile: null,
    bodyMeasurements: [
      measurement("2026-06-01", 90),
      measurement("2026-06-08", 89),
      measurement("2026-06-15", 88),
      measurement("2026-06-22", 87),
    ],
    benchmarks: [],
    now,
  });
  assert.equal(state.trendKgPerWeek, null);
});

test("getBodyState: BMI aus aufgelöstem Gewicht und Profilgröße", () => {
  const state = getBodyState({
    profile: { body_mass_kg: 70, height_cm: 175 },
    bodyMeasurements: [],
    benchmarks: [],
    now,
  });
  assert.ok(Math.abs(state.bmi - 22.857142857142858) < 1e-9);
});

test("getBodyState: mass7dAvgKg nutzt den lokalen Kalendertag von `now`, nicht dessen Uhrzeit (Regression: TZ-Grenzfall)", () => {
  // 00:30 Uhr lokal, z.B. Europe/Berlin: das UTC-Äquivalent liegt noch vor UTC-Mitternacht des
  // lokalen Kalendertags - ein Fenster auf Basis von `now.getTime()` direkt würde die heutige
  // Messung (als "YYYY-MM-DD" bei UTC-Mitternacht geparst) fälschlich aus dem 7-Tage-Fenster werfen.
  const earlyMorningNow = new Date("2026-09-23T00:30:00");
  const measurements = [
    measurement("2026-09-21", 82.0),
    measurement("2026-09-22", 81.8),
    measurement(toLocalDateString(earlyMorningNow), 81.6),
  ];
  const state = getBodyState({ profile: null, bodyMeasurements: measurements, benchmarks: [], now: earlyMorningNow });
  const expected = getRollingAverage(measurements, toLocalDateString(earlyMorningNow), 7);
  assert.equal(state.mass7dAvgKg, expected);
  assert.ok(Math.abs(state.mass7dAvgKg - (82.0 + 81.8 + 81.6) / 3) < 0.001, `got ${state.mass7dAvgKg}`);
});

test("getBodyState: eine Messung von heute zählt für den Trend, auch bei nicht-mitternächtlichem `now` (Regression: TZ-Grenzfall, §50)", () => {
  const earlyMorningNow = new Date("2026-09-23T00:30:00");
  const todayStr = toLocalDateString(earlyMorningNow);
  const measurements = [
    measurement("2026-09-02", 84.0),
    measurement("2026-09-09", 83.3),
    measurement("2026-09-16", 82.6),
    measurement(todayStr, 81.9), // "heute" - müsste im 28-Tage-Fenster liegen
  ];
  const state = getBodyState({ profile: null, bodyMeasurements: measurements, benchmarks: [], now: earlyMorningNow });
  // Nur 4 Punkte insgesamt - würde die heutige Messung fälschlich aus dem Fenster fallen, blieben
  // nur 3 Punkte übrig und trendKgPerWeek wäre null (§50: mind. 4 Punkte).
  assert.notEqual(state.trendKgPerWeek, null);
  assert.ok(Math.abs(state.trendKgPerWeek - -0.7) < 0.01, `got ${state.trendKgPerWeek}`);
});

test("getBodyState: null-Profil ohne jegliche Daten -> alles null, massSource null", () => {
  const state = getBodyState({ profile: null, bodyMeasurements: [], benchmarks: [], now });
  assert.deepEqual(state, {
    massKg: null,
    massSource: null,
    massAsOf: null,
    massStaleDays: null,
    mass7dAvgKg: null,
    bmi: null,
    trendKgPerWeek: null,
  });
});
