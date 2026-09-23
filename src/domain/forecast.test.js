import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FORECAST_HORIZON_WEEKS,
  SCENARIO_HORIZON_WEEKS,
  PRIORS,
  priorsForLevel,
  levelFromExperience,
  fitTrend,
  effectiveRate,
  projectSeries,
  projectionConfidence,
  getReliableE1rmSeries,
  weeksUntil,
  getRepsSeries,
  getBodyMassSeries,
  forecastExercise,
  forecastBodyMass,
  forecastRelativeStrength,
} from "./forecast.js";
import { toLocalDateString } from "./date.js";
import { getRollingAverage } from "./bodyData.js";
import { bmi } from "./metrics.js";
import { EXERCISES } from "../data/exercises.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

// Fester Zeitpunkt statt Date.now() für deterministische Fixtures (Fix-Runde 2).
const FIXED_NOW = new Date("2026-01-29T12:00:00.000Z").getTime();

test("Konstanten: Standardhorizont 12 Wochen, Szenario-Horizont 26 Wochen (§51/§107)", () => {
  assert.equal(FORECAST_HORIZON_WEEKS, 12);
  assert.equal(SCENARIO_HORIZON_WEEKS, 26);
});

test("priorsForLevel: unbekanntes/fehlendes Level fällt auf novice zurück (§107)", () => {
  assert.deepEqual(priorsForLevel(null), PRIORS.novice);
  assert.deepEqual(priorsForLevel("unknown-level"), PRIORS.novice);
  assert.deepEqual(priorsForLevel("advanced"), PRIORS.advanced);
});

test("levelFromExperience: none/beginner -> untrained, returning -> novice, Rest unverändert (§107)", () => {
  assert.equal(levelFromExperience("none"), "untrained");
  assert.equal(levelFromExperience("beginner"), "untrained");
  assert.equal(levelFromExperience("returning"), "novice");
  assert.equal(levelFromExperience("intermediate"), "intermediate");
  assert.equal(levelFromExperience("advanced"), "advanced");
  assert.equal(levelFromExperience(undefined), "novice");
  assert.equal(levelFromExperience(null), "novice");
  assert.equal(levelFromExperience("something-unexpected"), "novice");
});

// §92-Reihe: e1RM Woche 0-4 = 48,0 / 48,8 / 49,5 / 50,2 / 50,9, letzter Punkt = "now".
function buildE92Points(now) {
  const values = [48.0, 48.8, 49.5, 50.2, 50.9];
  return values.map((value, weekIndex) => ({
    t: now - (4 - weekIndex) * WEEK_MS,
    value,
  }));
}

test("fitTrend: §92-Reihe -> slopePerWeek ≈ 0,72 kg/Woche, y0 ≈ 50,9 kg (§50/§92)", () => {
  const now = FIXED_NOW;
  const fit = fitTrend(buildE92Points(now), now);

  assert.equal(fit.status, "OK");
  assert.equal(fit.n, 5);
  assert.ok(Math.abs(fit.slopePerWeek - 0.72) < 0.02, `slopePerWeek war ${fit.slopePerWeek}`);
  assert.ok(Math.abs(fit.y0 - 50.9) < 0.1, `y0 war ${fit.y0}`);
});

test("fitTrend: 3 geeignete Trainingstage -> NOT_ENOUGH_DATA, fehlend 1 Datenpunkt (§52/§98 Test 11)", () => {
  const now = FIXED_NOW;
  const points = [0, 2, 4].map((week) => ({ t: now - (4 - week) * WEEK_MS, value: 50 + week }));

  const fit = fitTrend(points, now);

  assert.equal(fit.status, "NOT_ENOUGH_DATA");
  assert.equal(fit.n, 3);
  assert.equal(fit.missing.points, 1);
  assert.equal(fit.missing.spanDays, 0);
});

test("fitTrend: 5 Punkte in 10 Tagen -> NOT_ENOUGH_DATA, fehlend 4 Tage Zeitspanne (§52)", () => {
  const now = FIXED_NOW;
  const points = [0, 2.5, 5, 7.5, 10].map((dayOffset) => ({
    t: now - (10 - dayOffset) * DAY_MS,
    value: 50 + dayOffset * 0.1,
  }));

  const fit = fitTrend(points, now);

  assert.equal(fit.status, "NOT_ENOUGH_DATA");
  assert.equal(fit.n, 5);
  assert.equal(fit.missing.points, 0);
  assert.equal(fit.missing.spanDays, 4);
});

test("fitTrend: ein zukünftiger Punkt (t > now) wird verworfen, nicht mitgezählt (§50 Vertrag x <= 0)", () => {
  const now = FIXED_NOW;
  // Die §92-Reihe (5 gültige Punkte) plus ein Ausreißer eine Woche in der Zukunft - ohne den
  // Future-Guard würde dieser Punkt mitgezählt (n=6) und die Regression verfälschen.
  const points = [...buildE92Points(now), { t: now + WEEK_MS, value: 999 }];

  const fit = fitTrend(points, now);

  assert.equal(fit.status, "OK");
  assert.equal(fit.n, 5, "der zukünftige Punkt darf nicht mitgezählt werden");
  assert.ok(Math.abs(fit.y0 - 50.9) < 0.1, `y0 war ${fit.y0}`);
});

test("fitTrend: entarteter Zeitraum (alle Punkte auf demselben Zeitstempel) -> NOT_ENOUGH_DATA auch bei minSpanDays 0", () => {
  const now = FIXED_NOW;
  const points = [0, 1, 2, 3].map(() => ({ t: now, value: 50 }));

  const fit = fitTrend(points, now, { minSpanDays: 0 });

  assert.equal(fit.status, "NOT_ENOUGH_DATA");
  assert.equal(fit.n, 4);
  assert.equal(fit.spanDays, 0);
});

// §51/§92/§98 Test 10 ("Prognose sättigt"): das §92-Rechenbeispiel läuft auf Kraftniveau novice
// (Halbwertszeit 12 Wochen, Obergrenze 2,0 %/Woche, §107) - der beobachtete Wochentrend
// (0,72 kg/Woche ≈ 1,41 % von y0) bleibt dort unterhalb der Obergrenze und wird NICHT gekappt.
test("projectSeries: §92-Reihe/novice sättigt klar unterhalb der linearen Fortschreibung (§51/§98 Test 10)", () => {
  const now = FIXED_NOW;
  const fit = fitTrend(buildE92Points(now), now);
  const priors = priorsForLevel("novice");

  const series = projectSeries({ fit, horizonWeeks: 12, priors, kind: "e1rm", now });

  const week4 = series.find((p) => p.weeksAhead === 4);
  const week12 = series.find((p) => p.weeksAhead === 12);
  const linearWeek12 = fit.y0 + fit.slopePerWeek * 12;

  assert.ok(Math.abs(linearWeek12 - 59.6) < 0.05, `lineare Fortschreibung war ${linearWeek12}`);
  assert.ok(week12.value < linearWeek12, "Woche 12 muss unter der linearen Fortschreibung liegen");
  assert.ok(week12.value > week4.value, "Woche 12 muss noch über Woche 4 liegen (weiter steigend)");
  assert.ok(week12.value >= 55 && week12.value <= 58, `Woche-12-Wert war ${week12.value}`);

  const halfWidth4 = (week4.upper - week4.lower) / 2;
  const halfWidth12 = (week12.upper - week12.lower) / 2;
  assert.ok(halfWidth12 > halfWidth4, "Band muss mit dem Horizont breiter werden");

  const week0 = series.find((p) => p.weeksAhead === 0);
  assert.equal(week0.lower, week0.value);
  assert.equal(week0.upper, week0.value);
});

// §107-Kappungs-Demonstration auf derselben §92-Reihe: bei Kraftniveau intermediate (Obergrenze
// 1,0 %/Woche statt novices 2,0 %/Woche) überschreitet derselbe beobachtete Trend
// (1,41 %/Woche) die niedrigere Obergrenze und wird auf 1,0 %/Woche (≈ 0,509 kg/Woche) gekappt -
// die Prognose fällt dadurch spürbar flacher aus als bei novice (Woche 12 ≈ 54,7 statt ≈ 57,2 kg).
test("projectSeries: dieselbe §92-Reihe wird bei Kraftniveau intermediate stärker gekappt (§107)", () => {
  const now = FIXED_NOW;
  const fit = fitTrend(buildE92Points(now), now);
  const priors = priorsForLevel("intermediate");

  const { bEff } = effectiveRate({ fit, priors, kind: "e1rm" });
  assert.ok(Math.abs((bEff / fit.y0) * 100 - 1.0) < 1e-9, `verwendete Rate war ${(bEff / fit.y0) * 100} %`);

  const series = projectSeries({ fit, horizonWeeks: 12, priors, kind: "e1rm", now });
  const week12 = series.find((p) => p.weeksAhead === 12);

  assert.ok(Math.abs(week12.value - 54.7) < 0.3, `Woche-12-Wert war ${week12.value}`);
});

test("effectiveRate: advanced + 5 %/Woche beobachtet -> gekappt auf 0,4 %/Woche (§107/§98 Test 12)", () => {
  const y0 = 80;
  const fit = { y0, slopePerWeek: 0.05 * y0 };
  const priors = priorsForLevel("advanced");

  const { bEff, maxRate } = effectiveRate({ fit, priors, kind: "e1rm" });

  assert.ok(Math.abs(maxRate - 0.32) < 1e-9, `maxRate war ${maxRate}`);
  assert.ok(Math.abs(bEff - 0.32) < 1e-9, `bEff war ${bEff}`);
  assert.ok(Math.abs((bEff / y0) * 100 - 0.4) < 1e-9, `verwendete Rate war ${(bEff / y0) * 100} %`);
});

test("projectSeries: negative Steigung wird gedämpft, nicht verstärkt (§94)", () => {
  const fit = { status: "OK", y0: 50, slopePerWeek: -0.5, residualStd: 0.5, spanWeeks: 6 };
  const priors = priorsForLevel("novice"); // maxRate = 2% von 50 = 1,0 -> -0,5 wird nicht gekappt

  const series = projectSeries({ fit, horizonWeeks: 12, priors, kind: "e1rm", now: 0 });

  for (const point of series) {
    if (point.weeksAhead === 0) continue;
    const growth = point.value - fit.y0;
    assert.ok(
      Math.abs(growth) < Math.abs(fit.slopePerWeek) * point.weeksAhead,
      `Woche ${point.weeksAhead}: |G|=${Math.abs(growth)} sollte < |b|*h=${Math.abs(fit.slopePerWeek) * point.weeksAhead} sein`,
    );
  }
});

test("projectSeries: ceiling deckelt value/upper, lower bleibt <= value (§107)", () => {
  const fit = { status: "OK", y0: 50, slopePerWeek: 2, residualStd: 0.5, spanWeeks: 6 };
  const priors = priorsForLevel("novice");

  const series = projectSeries({ fit, horizonWeeks: 12, priors, kind: "e1rm", ceiling: 52, now: 0 });

  for (const point of series) {
    assert.ok(point.value <= 52);
    assert.ok(point.upper <= 52);
    assert.ok(point.lower <= point.value);
  }
});

test("projectionConfidence: delegiert 1:1 an metrics.trendConfidence (§52, Controller-Ruling)", () => {
  // steadyNovice: 10 Datenpunkte, minimales Rauschen -> Streuung weit unter 4 % -> HIGH
  {
    const now = 9 * 4 * DAY_MS;
    const points = Array.from({ length: 10 }, (_, i) => ({
      t: i * 4 * DAY_MS,
      value: 50 + 0.1 * (i * 4) + (i % 2 === 0 ? 0.02 : -0.02),
    }));
    const fit = fitTrend(points, now);
    assert.equal(fit.status, "OK");
    const scatterRatio = fit.residualStd / fit.y0;
    assert.ok(scatterRatio <= 0.04, `scatterRatio war ${scatterRatio}`);
    assert.equal(projectionConfidence(fit.n, scatterRatio), "HIGH");
  }

  // noisy: 10 Datenpunkte, ±5 % Rauschen -> Streuung über 4 % -> MEDIUM (nicht HIGH)
  {
    const now = 9 * 4 * DAY_MS;
    const points = Array.from({ length: 10 }, (_, i) => ({
      t: i * 4 * DAY_MS,
      value: 50 + 0.1 * (i * 4) + (i % 2 === 0 ? 2.5 : -2.5),
    }));
    const fit = fitTrend(points, now);
    assert.equal(fit.status, "OK");
    const scatterRatio = fit.residualStd / fit.y0;
    assert.ok(scatterRatio > 0.04, `scatterRatio war ${scatterRatio}`);
    assert.equal(projectionConfidence(fit.n, scatterRatio), "MEDIUM");
  }

  // tooFew: nur 3 Datenpunkte -> LOW, unabhängig von der Streuung
  assert.equal(projectionConfidence(3, 0.0), "LOW");
});

test("projectionConfidence: 5 Datenpunkte mit minimaler Streuung bleiben MEDIUM, nicht HIGH (§52 Grenzfall, n < 8)", () => {
  const now = 4 * 4 * DAY_MS;
  const points = Array.from({ length: 5 }, (_, i) => ({
    t: i * 4 * DAY_MS,
    value: 50 + 0.1 * (i * 4) + (i % 2 === 0 ? 0.02 : -0.02),
  }));

  const fit = fitTrend(points, now);
  assert.equal(fit.status, "OK");
  assert.equal(fit.n, 5);

  const scatterRatio = fit.residualStd / fit.y0;
  assert.ok(scatterRatio <= 0.04, `scatterRatio war ${scatterRatio}`);
  assert.equal(projectionConfidence(fit.n, scatterRatio), "MEDIUM");
});

const PULLUP = { id: "pullup", load_mode: "external_each_hand" };

function makeLog(overrides) {
  return {
    exercise_id: PULLUP.id,
    variation_id: "pronated",
    load_each_kg: 20,
    reps: 8,
    rir: 2,
    technique_score: "good",
    pain_score: "none",
    timestamp: "2026-01-01T10:00:00.000Z",
    ...overrides,
  };
}

test("getReliableE1rmSeries: 20 kg x 8 Wdh each-hand -> Gesamtlast-e1RM 50,67 kg (§37)", () => {
  const series = getReliableE1rmSeries([makeLog({})], PULLUP);

  assert.equal(series.length, 1);
  assert.ok(Math.abs(series[0].value - 50.6667) < 0.001, `Wert war ${series[0].value}`);
});

test("getReliableE1rmSeries: filtert Technik/Schmerz/Reps/RIR und bündelt je Kalendertag (§37/§52)", () => {
  const setLogs = [
    makeLog({ timestamp: "2026-01-01T09:00:00.000Z", load_each_kg: 18, reps: 8, rir: 2 }),
    // besserer Satz am selben Tag -> gewinnt
    makeLog({ timestamp: "2026-01-01T11:00:00.000Z", load_each_kg: 22, reps: 8, rir: 2 }),
    // schlechte Technik -> raus
    makeLog({ timestamp: "2026-01-02T10:00:00.000Z", technique_score: "failed" }),
    // zu starker Schmerz -> raus
    makeLog({ timestamp: "2026-01-03T10:00:00.000Z", pain_score: "severe" }),
    // außerhalb 3-10 Wdh -> raus
    makeLog({ timestamp: "2026-01-04T10:00:00.000Z", reps: 12 }),
    // RIR über 3 -> raus
    makeLog({ timestamp: "2026-01-05T10:00:00.000Z", rir: 5 }),
    // RIR unbekannt -> raus (Controller-Ruling)
    makeLog({ timestamp: "2026-01-06T10:00:00.000Z", rir: null }),
    // keine externe Last -> raus
    makeLog({ timestamp: "2026-01-07T10:00:00.000Z", load_each_kg: 0 }),
    // anderer Übungs-Datensatz -> raus
    makeLog({ timestamp: "2026-01-08T10:00:00.000Z", exercise_id: "other" }),
    // gültiger zweiter Tag
    makeLog({ timestamp: "2026-01-09T10:00:00.000Z", load_each_kg: 24, reps: 6, rir: 1 }),
  ];

  const series = getReliableE1rmSeries(setLogs, PULLUP);

  assert.equal(series.length, 2);
  assert.ok(series[0].t < series[1].t, "Reihe muss aufsteigend sortiert sein");
  // Tag 1 (2026-01-01): der bessere der beiden gültigen Sätze (22kg x 8) gewinnt.
  assert.ok(Math.abs(series[0].value - estimatedOneRepMaxExpected(22, 8)) < 0.001);
  assert.ok(Math.abs(series[1].value - estimatedOneRepMaxExpected(24, 6)) < 0.001);

  function estimatedOneRepMaxExpected(loadEachKg, reps) {
    return loadEachKg * (1 + reps / 30) * 2;
  }
});

test("getReliableE1rmSeries: external_total zählt die Last nur einfach (§37)", () => {
  const gobletSquat = { id: "goblet-squat", load_mode: "external_total" };
  const series = getReliableE1rmSeries([makeLog({ exercise_id: "goblet-squat", load_each_kg: 20, reps: 8 })], gobletSquat);

  assert.equal(series.length, 1);
  assert.ok(Math.abs(series[0].value - 25.3333) < 0.001, `Wert war ${series[0].value}`);
});

test("getReliableE1rmSeries: t liegt auf Ortszeit-Mitternacht des Log-Datums, nicht UTC-Mitternacht", () => {
  const timestamp = "2026-06-15T22:30:00.000Z";
  const series = getReliableE1rmSeries([makeLog({ timestamp })], PULLUP);

  assert.equal(series.length, 1);

  // Das lokale Kalenderdatum dieses Zeitstempels hängt von der Zeitzone der Testumgebung ab (22:30
  // UTC kann je nach Offset schon der nächste lokale Tag sein) - deshalb wird das erwartete Datum
  // über dieselbe toLocalDateString-Logik wie die Produktionsfunktion hergeleitet, statt es fix
  // anzunehmen. Der eigentliche Test bleibt: t entspricht der lokalen (new Date(y, m-1, d))
  // Mitternacht dieses Datums, NICHT new Date(dateStr).getTime() (das wäre UTC-Mitternacht).
  const dateStr = toLocalDateString(new Date(timestamp));
  const [year, month, day] = dateStr.split("-").map(Number);
  const expectedLocalMidnight = new Date(year, month - 1, day).getTime();
  const utcMidnight = new Date(dateStr).getTime();

  assert.equal(series[0].t, expectedLocalMidnight);
  if (expectedLocalMidnight !== utcMidnight) {
    assert.notEqual(series[0].t, utcMidnight, "t darf nicht auf UTC-Mitternacht liegen");
  }
});

function buildSeries(points) {
  return points.map(([weeksAhead, value, lower, upper]) => ({
    t: weeksAhead * WEEK_MS,
    weeksAhead,
    value,
    lower,
    upper,
  }));
}

test("weeksUntil: direction up -> earliest kreuzt vor center, latest kreuzt innerhalb der Serie nie (Controller-Ruling)", () => {
  // Ein Band, das mit dem Horizont immer weiter auseinanderläuft (upper steigt, lower fällt) -
  // typisch für eine wachsende Konfidenzband-Breite (§51/§107): der optimistische Zweig (upper)
  // erreicht das Ziel früh, der konservative Zweig (lower) driftet stattdessen vom Ziel weg und
  // kreuzt es innerhalb der Serie gar nicht mehr -> `latest: null`.
  const series = buildSeries([
    [0, 50, 50, 50],
    [1, 51, 49, 53],
    [2, 52, 48, 56],
    [3, 53, 47, 59],
    [4, 54, 46, 62],
    [5, 55, 45, 65],
  ]);

  // Ziel 53: value (center) erreicht es bei Woche 3; upper (earliest) schon bei Woche 1
  // (51 + 2 = 53); lower fällt monoton (50, 49, 48, ...) und erreicht 53 nie -> latest: null.
  const result = weeksUntil(series, 53, "up");
  assert.deepEqual(result, { center: 3, earliest: 1, latest: null });
});

test("weeksUntil: center/earliest/latest kreuzen an unterschiedlichen Wochen (Controller-Ruling)", () => {
  const series = buildSeries([
    [0, 50, 46, 51],
    [1, 52, 48, 53],
    [2, 54, 50, 55],
    [3, 56, 52, 57],
  ]);

  // Ziel 51: value erreicht es Woche 1 (52), upper (optimistisch/früher) schon Woche 0 (51),
  // lower (spätestens/konservativ) erst Woche 3 (52).
  const result = weeksUntil(series, 51, "up");
  assert.deepEqual(result, { center: 1, earliest: 0, latest: 3 });
});

test("weeksUntil: Ziel bereits bei weeksAhead 0 erreicht zählt als 0 (Controller-Ruling)", () => {
  // Woche 0 hat laut §51/§107 immer ein Band der Breite 0 (value === lower === upper) - genau der
  // Fall, in dem alle drei Beine (center/earliest/latest) das Ziel gemeinsam bei 0 kreuzen können.
  const series = buildSeries([
    [0, 50, 50, 50],
    [1, 51, 49.5, 52.5],
  ]);

  const result = weeksUntil(series, 50, "up");
  assert.deepEqual(result, { center: 0, earliest: 0, latest: 0 });
});

test("weeksUntil: direction down -> center/earliest/latest je nach value/lower/upper", () => {
  const series = buildSeries([
    [0, 90, 89, 91],
    [1, 89, 88, 90],
    [2, 88, 87, 89],
    [3, 87, 86, 88],
  ]);

  // Ziel 88 (Gewichtsabnahme): value erreicht es Woche 2, lower (optimistisch) schon Woche 1
  // (88), upper (spätestens) erst Woche 3 (88).
  const result = weeksUntil(series, 88, "down");
  assert.deepEqual(result, { center: 2, earliest: 1, latest: 3 });
});

test("weeksUntil: Ziel außerhalb der Serie -> null je nicht kreuzendem Bein", () => {
  const series = buildSeries([
    [0, 50, 49, 51],
    [1, 51, 49.5, 52.5],
    [2, 52, 50, 54],
  ]);

  const result = weeksUntil(series, 100, "up");
  assert.deepEqual(result, { center: null, earliest: null, latest: null });
});

// ---------------------------------------------------------------------------------------------
// §107 Composite-Forecasts: getRepsSeries, getBodyMassSeries, forecastExercise, forecastBodyMass,
// forecastRelativeStrength.
// ---------------------------------------------------------------------------------------------

const PUSH_UP = EXERCISES.find((e) => e.id === "push_up");
const STANDARD_RANK = PUSH_UP.variations.find((v) => v.id === "standard").difficulty_rank;
const TOP_VARIATION = [...PUSH_UP.variations].sort((a, b) => b.difficulty_rank - a.difficulty_rank)[0];

function makeRepsLog({ variationId, timestamp, reps, technique_score = "good", pain_score = "none" }) {
  return {
    exercise_id: PUSH_UP.id,
    variation_id: variationId,
    timestamp,
    reps,
    technique_score,
    pain_score,
  };
}

// Fünf wöchentliche Maximalversuche (9/10/11/12/13 Wdh, letzter Punkt = "now") - ein klarer,
// unkomprimierter Aufwärtstrend Richtung der oberen Wiederholungsgrenze (§63/§107).
function buildRisingRepsLogs(now, variationId) {
  const values = [9, 10, 11, 12, 13];
  return values.map((reps, weekIndex) => ({
    reps,
    weekIndex,
    log: makeRepsLog({
      variationId,
      timestamp: new Date(now - (4 - weekIndex) * WEEK_MS).toISOString(),
      reps,
    }),
  })).map((x) => x.log);
}

test("getRepsSeries: bündelt je Kalendertag den besten Wiederholungswert, ohne Rep/RIR-Filter (§37/§52)", () => {
  const now = FIXED_NOW;
  const setLogs = [
    makeRepsLog({ variationId: "standard", timestamp: "2026-01-01T09:00:00.000Z", reps: 10 }),
    // besserer Satz am selben Tag -> gewinnt
    makeRepsLog({ variationId: "standard", timestamp: "2026-01-01T18:00:00.000Z", reps: 13 }),
    // schlechte Technik -> raus
    makeRepsLog({ variationId: "standard", timestamp: "2026-01-02T10:00:00.000Z", reps: 20, technique_score: "failed" }),
    // zu starker Schmerz -> raus
    makeRepsLog({ variationId: "standard", timestamp: "2026-01-03T10:00:00.000Z", reps: 20, pain_score: "severe" }),
    // andere Variante -> raus (§31)
    makeRepsLog({ variationId: "progression_1", timestamp: "2026-01-04T10:00:00.000Z", reps: 1 }),
    // anderer Übungsdatensatz -> raus
    { ...makeRepsLog({ variationId: "standard", timestamp: "2026-01-05T10:00:00.000Z", reps: 20 }), exercise_id: "other" },
    // gültiger zweiter Tag
    makeRepsLog({ variationId: "standard", timestamp: "2026-01-06T10:00:00.000Z", reps: 14 }),
  ];

  const series = getRepsSeries(setLogs, PUSH_UP, "standard");

  assert.equal(series.length, 2);
  assert.equal(series[0].value, 13);
  assert.equal(series[1].value, 14);
  assert.ok(series[0].t < series[1].t);
});

test("forecastExercise (reps): nextVariation.weeks ist ein Bereich für eine steigende Serie Richtung rep_range_volume[1] (§63/§107)", () => {
  const now = FIXED_NOW;
  const setLogs = buildRisingRepsLogs(now, "standard");

  const result = forecastExercise({ setLogs, exercise: PUSH_UP, currentVariationId: "standard", level: "novice", now });

  assert.equal(result.kind, "reps");
  assert.equal(result.status, "OK");
  assert.equal(result.nextVariation.atTopRung, false);
  assert.equal(result.nextVariation.targetReps, PUSH_UP.rep_range_volume[1]);
  assert.equal(result.nextVariation.variationId, "progression_1");
  assert.ok(result.nextVariation.weeks !== null, "weeks muss gesetzt sein");
  const { center, earliest, latest } = result.nextVariation.weeks;
  assert.ok(typeof center === "number" && center >= 0 && center <= SCENARIO_HORIZON_WEEKS, `center war ${center}`);
  assert.ok(earliest !== null && earliest <= center, `earliest (${earliest}) sollte <= center (${center}) sein`);
  assert.ok(latest === null || latest >= center, `latest (${latest}) sollte >= center (${center}) sein, falls gesetzt`);
});

test("forecastExercise (reps): auf der obersten Sprosse der Leiter entfällt der Variantenwechsel - atTopRung true, weeks/variationId null (§63)", () => {
  const now = FIXED_NOW;
  const setLogs = buildRisingRepsLogs(now, TOP_VARIATION.id);

  const result = forecastExercise({
    setLogs,
    exercise: PUSH_UP,
    currentVariationId: TOP_VARIATION.id,
    level: "novice",
    now,
  });

  assert.equal(result.status, "OK", "die oberste Sprosse hat weiterhin eine normale e1RM/Wdh-Prognose");
  assert.deepEqual(result.nextVariation, {
    variationId: null,
    targetReps: PUSH_UP.rep_range_volume[1],
    weeks: null,
    atTopRung: true,
  });
});

test("forecastExercise (reps): ein Variantenwechsel startet eine neue Messserie - Sätze der anderen Variante werden ignoriert (§31)", () => {
  const now = FIXED_NOW;
  const standardLogs = buildRisingRepsLogs(now, "standard");
  const otherVariationLogs = buildRisingRepsLogs(now, "progression_1").map((log) => ({
    ...log,
    reps: 1,
    timestamp: new Date(new Date(log.timestamp).getTime() + DAY_MS).toISOString(),
  }));

  const onlyStandard = forecastExercise({
    setLogs: standardLogs,
    exercise: PUSH_UP,
    currentVariationId: "standard",
    level: "novice",
    now,
  });
  const mixed = forecastExercise({
    setLogs: [...standardLogs, ...otherVariationLogs],
    exercise: PUSH_UP,
    currentVariationId: "standard",
    level: "novice",
    now,
  });

  assert.deepEqual(mixed.history, onlyStandard.history, "Sätze der anderen Variante dürfen die Serie nicht verändern");
  assert.deepEqual(mixed.fit, onlyStandard.fit);
});

test("forecastExercise: NOT_ENOUGH_DATA propagiert mit missing, series leer, Konfidenz LOW (§52)", () => {
  const now = FIXED_NOW;
  const setLogs = buildRisingRepsLogs(now, "standard").slice(0, 2); // nur 2 Punkte, zu wenig (§52)

  const result = forecastExercise({ setLogs, exercise: PUSH_UP, currentVariationId: "standard", level: "novice", now });

  assert.equal(result.status, "NOT_ENOUGH_DATA");
  assert.ok(result.missing);
  assert.deepEqual(result.series, []);
  assert.equal(result.confidence, "LOW");
});

// 15 tägliche Messungen (Spanne 14 Tage), Gewichtsverlust exakt 0,2 kg/Tag - deutlich über der
// Kappungsgrenze min(1 kg, 1 %)/Woche (§107).
function buildLosingMassMeasurements(now) {
  const measurements = [];
  for (let i = 0; i <= 14; i++) {
    const t = now - (14 - i) * DAY_MS;
    measurements.push({ date: toLocalDateString(new Date(t)), body_mass_kg: 80 - 0.2 * i });
  }
  return measurements;
}

test("getBodyMassSeries: Werte entsprechen dem 7-Tage-Mittel (getRollingAverage) je Messtag (§70)", () => {
  const now = FIXED_NOW;
  const measurements = buildLosingMassMeasurements(now);

  const series = getBodyMassSeries(measurements);

  assert.equal(series.length, measurements.length);
  // Jeder Punkt muss exakt getRollingAverage(measurements, date, 7) entsprechen, in aufsteigender
  // Reihenfolge parallel zu den (bereits aufsteigend sortierten) measurements.
  measurements.forEach((m, i) => {
    assert.equal(series[i].value, getRollingAverage(measurements, m.date, 7));
  });
});

test("forecastBodyMass: Gewichtsverlust 0,2 kg/Tag wird auf min(1 kg, 1 %)/Woche gekappt (§107)", () => {
  const now = FIXED_NOW;
  const measurements = buildLosingMassMeasurements(now);

  const result = forecastBodyMass({ measurements, heightCm: null, now });
  assert.equal(result.status, "OK");

  const { bEff, maxRate } = effectiveRate({ fit: result.fit, priors: PRIORS.bodyMass, kind: "bodyMass" });
  const expectedCap = Math.min(PRIORS.bodyMass.maxLossKg, (PRIORS.bodyMass.maxLossPct / 100) * result.fit.y0);

  assert.ok(Math.abs(result.fit.slopePerWeek) > expectedCap, "der beobachtete Trend muss über der Kappung liegen");
  assert.ok(Math.abs(maxRate - expectedCap) < 1e-9, `maxRate war ${maxRate}, erwartet ${expectedCap}`);
  assert.ok(Math.abs(bEff + maxRate) < 1e-9, "bEff sollte auf -maxRate gekappt sein (Gewichtsverlust)");
  assert.equal(result.bmiSeries, null, "ohne heightCm gibt es keine BMI-Serie");
});

test("forecastBodyMass: Mindestbandbreite 0,3 kg bei minimalem Trend/Rauschen (§107)", () => {
  const now = FIXED_NOW;
  const measurements = [];
  for (let i = 0; i <= 14; i++) {
    const t = now - (14 - i) * DAY_MS;
    measurements.push({ date: toLocalDateString(new Date(t)), body_mass_kg: 70 + (i % 2 === 0 ? 0.01 : -0.01) });
  }

  const result = forecastBodyMass({ measurements, heightCm: null, now });
  assert.equal(result.status, "OK");

  const week1 = result.series.find((p) => p.weeksAhead === 1);
  const halfWidth = (week1.upper - week1.lower) / 2;
  assert.ok(Math.abs(halfWidth - 0.3) < 0.01, `Bandbreite/2 war ${halfWidth}, erwartet Mindestbreite 0,3`);
});

test("forecastBodyMass: BMI-Serie ist eine monotone Abbildung der Gewichtsserie über bmi(), null ohne heightCm (§107)", () => {
  const now = FIXED_NOW;
  const measurements = buildLosingMassMeasurements(now);
  const heightCm = 180;

  const result = forecastBodyMass({ measurements, heightCm, now });

  assert.equal(result.bmiSeries.length, result.series.length);
  result.series.forEach((p, i) => {
    assert.equal(result.bmiSeries[i].value, bmi(p.value, heightCm));
    assert.equal(result.bmiSeries[i].lower, bmi(p.lower, heightCm));
    assert.equal(result.bmiSeries[i].upper, bmi(p.upper, heightCm));
    assert.ok(result.bmiSeries[i].lower <= result.bmiSeries[i].value);
    assert.ok(result.bmiSeries[i].value <= result.bmiSeries[i].upper);
  });

  const withoutHeight = forecastBodyMass({ measurements, heightCm: null, now });
  assert.equal(withoutHeight.bmiSeries, null);
});

test("forecastBodyMass: NOT_ENOUGH_DATA propagiert mit missing (§52)", () => {
  const now = FIXED_NOW;
  const measurements = buildLosingMassMeasurements(now).slice(0, 2);

  const result = forecastBodyMass({ measurements, heightCm: 180, now });

  assert.equal(result.status, "NOT_ENOUGH_DATA");
  assert.ok(result.missing);
  assert.deepEqual(result.series, []);
  assert.deepEqual(result.bmiSeries, []);
  assert.equal(result.confidence, "LOW");
});

test("forecastRelativeStrength: Kreuzgrenzen - lower = e.lower/bm.upper, upper = e.upper/bm.lower (§39)", () => {
  const exerciseForecast = {
    kind: "e1rm",
    status: "OK",
    series: buildSeries([
      [0, 50, 50, 50],
      [1, 51, 49, 53],
    ]),
  };
  const bodyMassForecast = {
    status: "OK",
    series: buildSeries([
      [0, 80, 80, 80],
      [1, 79, 78, 80],
    ]),
  };

  const result = forecastRelativeStrength({ exerciseForecast, bodyMassForecast, currentBodyMassKg: 80 });

  assert.equal(result.length, 2);
  assert.equal(result[0].value, 50 / 80);
  assert.equal(result[0].lower, 50 / 80);
  assert.equal(result[0].upper, 50 / 80);
  assert.equal(result[1].value, 51 / 79);
  assert.equal(result[1].lower, 49 / 80, "lower = e.lower / bm.upper");
  assert.equal(result[1].upper, 53 / 78, "upper = e.upper / bm.lower");
});

test("forecastRelativeStrength: ohne Körpergewichtsprognose wird durch die konstante aktuelle Masse geteilt (§39)", () => {
  const exerciseForecast = {
    kind: "e1rm",
    status: "OK",
    series: buildSeries([
      [0, 50, 49, 51],
      [1, 51, 49, 53],
    ]),
  };

  const result = forecastRelativeStrength({ exerciseForecast, bodyMassForecast: null, currentBodyMassKg: 80 });

  assert.equal(result.length, 2);
  assert.equal(result[0].value, 50 / 80);
  assert.equal(result[0].lower, 49 / 80);
  assert.equal(result[0].upper, 51 / 80);

  assert.deepEqual(forecastRelativeStrength({ exerciseForecast, bodyMassForecast: null, currentBodyMassKg: null }), []);
  assert.deepEqual(forecastRelativeStrength({ exerciseForecast, bodyMassForecast: null, currentBodyMassKg: 0 }), []);
});

test("forecastRelativeStrength: nur für kind e1rm mit Status OK, sonst leere Serie (§39)", () => {
  assert.deepEqual(
    forecastRelativeStrength({ exerciseForecast: { kind: "reps", status: "OK", series: [] }, bodyMassForecast: null, currentBodyMassKg: 80 }),
    [],
  );
  assert.deepEqual(
    forecastRelativeStrength({ exerciseForecast: { kind: "e1rm", status: "NOT_ENOUGH_DATA", series: [] }, bodyMassForecast: null, currentBodyMassKg: 80 }),
    [],
  );
});

test("forecastExercise: Hip Thrust (bodyweight_plus_load, progression load) - NOT_APPLICABLE, keine e1RM-Prognose aus der Zusatzlast (§41)", () => {
  const exercise = EXERCISES.find((e) => e.id === "hip_thrust");
  const now = new Date(2026, 5, 15).getTime();
  const setLogs = [];
  for (let i = 0; i < 8; i++) {
    setLogs.push({
      exercise_id: "hip_thrust",
      variation_id: exercise.variations[0].id,
      load_each_kg: 20 + i,
      reps: 8,
      rir: 2,
      technique_score: "good",
      pain_score: "none",
      timestamp: new Date(now - (28 - i * 4) * 24 * 60 * 60 * 1000).toISOString(),
    });
  }
  const result = forecastExercise({ setLogs, exercise, currentVariationId: exercise.variations[0].id, level: "novice", now });
  assert.equal(result.status, "NOT_APPLICABLE");
  assert.deepEqual(result.series, []);
  assert.deepEqual(getReliableE1rmSeries(setLogs, exercise), []);
});

test("getReliableE1rmSeries: Goblet Squat (external_total) - Gesamtlast = Einheitslast, kein ×2 (§37, Controller-Ruling)", () => {
  const exercise = EXERCISES.find((e) => e.id === "goblet_squat");
  const log = {
    exercise_id: "goblet_squat",
    variation_id: exercise.variations[0].id,
    load_each_kg: 20,
    reps: 8,
    rir: 2,
    technique_score: "good",
    pain_score: "none",
    timestamp: new Date(2026, 5, 10, 12).toISOString(),
  };
  const [point] = getReliableE1rmSeries([log], exercise);
  assert.ok(Math.abs(point.value - 20 * (1 + 8 / 30)) < 1e-9);
});

test("forecastExercise: ein kg-Deckel wird nie auf eine Wiederholungsprognose angewendet (§107, Final-Review M7)", () => {
  const exercise = EXERCISES.find((e) => e.id === "push_up");
  const now = new Date(2026, 5, 15).getTime();
  const setLogs = [];
  for (let i = 0; i < 8; i++) {
    setLogs.push({
      exercise_id: "push_up",
      variation_id: "standard",
      load_each_kg: 0,
      reps: 8 + i,
      rir: 2,
      technique_score: "good",
      pain_score: "none",
      timestamp: new Date(now - (28 - i * 4) * 24 * 60 * 60 * 1000).toISOString(),
    });
  }
  const uncapped = forecastExercise({ setLogs, exercise, currentVariationId: "standard", level: "novice", now });
  const withCeiling = forecastExercise({ setLogs, exercise, currentVariationId: "standard", level: "novice", ceiling: 5, now });

  assert.equal(withCeiling.kind, "reps");
  assert.equal(withCeiling.ceiling, null);
  assert.deepEqual(withCeiling.series, uncapped.series);
});

test("forecastExercise: e1RM-Prognose führt den Deckel am Ergebnis mit und kappt die Serie (§107)", () => {
  const exercise = EXERCISES.find((e) => e.id === "dumbbell_bench_press");
  const now = new Date(2026, 5, 15).getTime();
  const setLogs = [];
  for (let i = 0; i < 8; i++) {
    setLogs.push({
      exercise_id: "dumbbell_bench_press",
      variation_id: "flat_bench",
      load_each_kg: 16 + i,
      reps: 8,
      rir: 2,
      technique_score: "good",
      pain_score: "none",
      timestamp: new Date(now - (28 - i * 4) * 24 * 60 * 60 * 1000).toISOString(),
    });
  }
  const result = forecastExercise({ setLogs, exercise, currentVariationId: "flat_bench", level: "novice", ceiling: 60, now });
  assert.equal(result.ceiling, 60);
  assert.ok(result.series.every((p) => p.upper <= 60));
});
