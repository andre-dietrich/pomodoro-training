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
} from "./forecast.js";
import { toLocalDateString } from "./date.js";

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
