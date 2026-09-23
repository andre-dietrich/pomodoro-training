import { test } from "node:test";
import assert from "node:assert/strict";
import { getBodyState } from "./bodyState.js";
import { getRollingAverage } from "../bodyData.js";
import { linearTrend } from "../metrics.js";
import { toLocalDateString } from "../date.js";

const DAY_MS = 24 * 60 * 60 * 1000;

const now = new Date("2026-09-23T08:00:00");

function measurement(date, body_mass_kg) {
  return { date, body_mass_kg };
}

// N Kalendertage vor `now`, als "YYYY-MM-DD" - über toLocalDateString abgeleitet statt hartkodiert,
// damit Fixtures unabhängig von der Zeitzone des Test-Runners konsistent zu `now` bleiben.
function daysAgoStr(reference, daysAgo) {
  return toLocalDateString(new Date(reference.getTime() - daysAgo * DAY_MS));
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

// Regression (TZ-Grenzfall): `now` mit explizitem Zeitzonen-Offset statt eines Literals ohne
// Offset. Ein Literal ohne Offset (z.B. "2026-09-23T00:30:00") würde vom Test-Runner in dessen
// EIGENER lokaler Zeitzone interpretiert - je nachdem, wo der Test ausgeführt wird, wäre das ein
// anderer absoluter Zeitpunkt, und der Test würde den beabsichtigten Grenzfall (früher lokaler
// Morgen in einer UTC-vorauseilenden Zone wie Europe/Berlin) nicht zuverlässig abbilden. Mit einem
// festen "+02:00"-Offset (z.B. Europe/Berlin im Sommer) ist der absolute Zeitpunkt unabhängig vom
// Runner fix; `toLocalDateString(now)` liest dessen Kalendertag dann in der Zeitzone des Runners.
//
// Beide folgenden Tests prüfen den Vertrag "die Messung von toLocalDateString(now) fließt ein"
// direkt (Erwartungswert über dieselbe datums-string-basierte Fensterlogik berechnet, nie über
// now.getTime()) und bleiben deshalb korrekt, unabhängig davon, ob der Bug auf dem jeweiligen
// Runner überhaupt reproduzierbar ist. Der eigentliche Fehler (Messung des heutigen Tages fällt
// aus dem Fenster) tritt nur auf, wenn die lokale Kalendertagsgrenze des Runners der des UTC-
// Zeitpunkts voraus ist - unter TZ=UTC fallen lokale und UTC-Tagesgrenze zusammen, der Bug kann
// dort also grundsätzlich nicht reproduziert werden (ein Lauf unter TZ=UTC bleibt auf gebuggtem
// wie korrigiertem Code gleichermaßen grün). Zum Reproduzieren: `TZ=Europe/Berlin node --test ...`.
const earlyMorningNow = new Date("2026-09-23T00:30:00+02:00");

test("getBodyState: mass7dAvgKg entspricht getRollingAverage(..., toLocalDateString(now), 7) (Regression: TZ-Grenzfall)", () => {
  const todayStr = toLocalDateString(earlyMorningNow);
  const measurements = [
    measurement(daysAgoStr(earlyMorningNow, 2), 82.0),
    measurement(daysAgoStr(earlyMorningNow, 1), 81.8),
    measurement(todayStr, 81.6),
  ];
  const state = getBodyState({ profile: null, bodyMeasurements: measurements, benchmarks: [], now: earlyMorningNow });
  const expected = getRollingAverage(measurements, todayStr, 7);
  assert.equal(state.mass7dAvgKg, expected);
});

test("getBodyState: trendKgPerWeek berücksichtigt eine Messung vom Kalendertag toLocalDateString(now) (Regression: TZ-Grenzfall, §50)", () => {
  const todayStr = toLocalDateString(earlyMorningNow);
  const measurements = [
    measurement(daysAgoStr(earlyMorningNow, 21), 84.0),
    measurement(daysAgoStr(earlyMorningNow, 14), 83.3),
    measurement(daysAgoStr(earlyMorningNow, 7), 82.6),
    measurement(todayStr, 81.9),
  ];
  const state = getBodyState({ profile: null, bodyMeasurements: measurements, benchmarks: [], now: earlyMorningNow });

  // Erwartungswert unabhängig über dieselbe datums-string-basierte 28-Tage-Fensterlogik gebaut
  // (Vertrag: "alle Messungen bis einschließlich dem Kalendertag von `now`", nicht "bis zu dessen
  // Uhrzeit") - keine Wiederverwendung von bodyState-internem Code, nur derselbe Vertrag.
  const todayMs = new Date(todayStr).getTime();
  const windowStart = todayMs - 28 * DAY_MS;
  const expectedPoints = measurements
    .map((m) => ({ t: new Date(m.date).getTime(), value: m.body_mass_kg }))
    .filter((p) => p.t >= windowStart && p.t <= todayMs)
    .sort((a, b) => a.t - b.t);
  const expectedSlopePerWeek = linearTrend(expectedPoints).slope * 7 * DAY_MS;

  assert.ok(
    Math.abs(state.trendKgPerWeek - expectedSlopePerWeek) < 1e-9,
    `got ${state.trendKgPerWeek}, expected ${expectedSlopePerWeek}`,
  );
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
