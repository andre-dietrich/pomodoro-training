import { test } from "node:test";
import assert from "node:assert/strict";
import {
  GOAL_TYPES,
  GOAL_STATUS,
  GOAL_PLAUSIBILITY_LEVELS,
  evaluateGoal,
  checkGoalPlausibility,
  detectAchievedGoals,
  suggestGoals,
  bestRepsForGoalVariation,
  deriveGoalDirection,
  goalDirection,
} from "./goals.js";
import { forecastBodyMass, forecastExercise, forecastRelativeStrength, PRIORS } from "./forecast.js";
import { toLocalDateString } from "./date.js";
import { EXERCISES } from "../data/exercises.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

// Fester Zeitpunkt statt Date.now() für deterministische Fixtures (analog forecast.test.js).
// Bewusst Ortszeit-Mitternacht (nicht UTC-Mittag): goals.js rechnet Zieldaten als "YYYY-MM-DD"
// (toLocalDateString) und wieder zurück (localMidnight) - ein "now" mit Tageszeit-Anteil würde bei
// dieser Rundung eine halbe Tagesdifferenz einführen und exakte Wochenraten (z. B. §98 Test 14)
// verfälschen.
const FIXED_NOW = new Date(2026, 5, 15).getTime();

function localMidnight(dateStr) {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day).getTime();
}

function addWeeksIso(now, weeks) {
  return toLocalDateString(new Date(now + weeks * WEEK_MS));
}

// 41 tägliche Messungen, Körpergewicht fällt linear um `weeklyRateKg`/Woche. Genug Vorlauf (40 Tage)
// vor `now`, damit das 28-Tage-Fitfenster (§107) und der 7-Tage-Rollierende-Mittelwert (§70) davor
// nicht mehr von Randeffekten am Serienanfang betroffen sind.
function buildFallingMassMeasurements(now, weeklyRateKg, baseKg = 80, days = 40) {
  const dailyRate = weeklyRateKg / 7;
  const measurements = [];
  for (let i = 0; i <= days; i++) {
    const t = now - (days - i) * DAY_MS;
    measurements.push({ date: toLocalDateString(new Date(t)), body_mass_kg: baseKg - dailyRate * i });
  }
  return measurements;
}

function baseGoal(overrides) {
  return {
    id: "goal-1",
    exercise_id: null,
    variation_id: null,
    start_date: toLocalDateString(new Date(FIXED_NOW)),
    created_at: new Date(FIXED_NOW).toISOString(),
    achieved_at: null,
    archived_at: null,
    ...overrides,
  };
}

test("GOAL_TYPES/GOAL_STATUS/GOAL_PLAUSIBILITY_LEVELS: die vier Zieltypen, fünf Status und fünf Plausibilitätsstufen aus §106", () => {
  assert.deepEqual(GOAL_TYPES, ["body_mass", "exercise_e1rm", "exercise_reps", "relative_strength"]);
  assert.deepEqual(GOAL_STATUS, ["ACHIEVED", "AHEAD", "ON_TRACK", "BEHIND", "UNKNOWN"]);
  assert.deepEqual(GOAL_PLAUSIBILITY_LEVELS, ["OK", "AMBITIOUS", "IMPLAUSIBLE", "UNSAFE", "UNKNOWN"]);
});

test("evaluateGoal: Körpergewicht auf Kurs, Zieldatum ≈ Woche 9, nicht AHEAD (§106/§98 Test 13)", () => {
  const now = FIXED_NOW;
  const measurements = buildFallingMassMeasurements(now, 0.45);
  const forecast = forecastBodyMass({ measurements, heightCm: null, now });
  assert.equal(forecast.status, "OK");

  const current = forecast.fit.y0;
  const goal = baseGoal({
    type: "body_mass",
    target_value: current - 3,
    target_date: addWeeksIso(now, 10),
    start_value: current,
  });

  const result = evaluateGoal({ goal, current, forecast, priors: PRIORS.bodyMass, now });

  assert.equal(result.status, "ON_TRACK");
  assert.ok(result.projectedDate != null);
  const weeksAhead = Math.round((localMidnight(result.projectedDate) - now) / WEEK_MS);
  assert.equal(weeksAhead, 9, `Zieldatum sollte ~Woche 9 sein, war Woche ${weeksAhead}`);
  assert.ok(Math.abs(result.currentRatePerWeek + 0.45) < 0.01, `aktuelle Rate war ${result.currentRatePerWeek}`);
});

test("evaluateGoal: BEHIND bei konstantem Gewicht, benötigte Rate -0,375 kg/Woche (§106/§98 Test 14)", () => {
  // Vorzeichenkonvention: benötigteRate = (ziel - aktuell) / verbleibendeWochen (README §106) - beim
  // Abnehmen also negativ (Ziel liegt unter dem aktuellen Wert).
  const now = FIXED_NOW;
  const measurements = buildFallingMassMeasurements(now, 0);
  const forecast = forecastBodyMass({ measurements, heightCm: null, now });
  assert.equal(forecast.status, "OK");

  const current = forecast.fit.y0;
  assert.equal(current, 80, "konstantes Gewicht ohne Trend");

  const goal = baseGoal({
    type: "body_mass",
    target_value: current - 3,
    target_date: addWeeksIso(now, 8),
    start_value: current,
  });

  const result = evaluateGoal({ goal, current, forecast, priors: PRIORS.bodyMass, now });

  assert.equal(result.status, "BEHIND");
  assert.equal(result.requiredRatePerWeek, -0.375);
  assert.ok(Math.abs(result.currentRatePerWeek) < 1e-9, `aktuelle Rate sollte ~0 sein, war ${result.currentRatePerWeek}`);
  assert.equal(result.reason, "WRONG_DIRECTION");
});

test("evaluateGoal: AHEAD bei mindestens 14 Tagen Vorsprung (§106)", () => {
  const now = FIXED_NOW;
  const measurements = buildFallingMassMeasurements(now, 1.5);
  const forecast = forecastBodyMass({ measurements, heightCm: null, now });
  assert.equal(forecast.status, "OK");

  const current = forecast.fit.y0;
  const goal = baseGoal({
    type: "body_mass",
    target_value: current - 3,
    target_date: addWeeksIso(now, 10),
    start_value: current,
  });

  const result = evaluateGoal({ goal, current, forecast, priors: PRIORS.bodyMass, now });

  assert.equal(result.status, "AHEAD");
  const marginDays = (localMidnight(goal.target_date) - localMidnight(result.projectedDate)) / DAY_MS;
  assert.ok(marginDays >= 14, `Vorsprung war nur ${marginDays} Tage`);
});

test("evaluateGoal: BEHIND/LATE - Prognose erreicht das Ziel innerhalb 26 Wochen, aber erst nach target_date (§106)", () => {
  const now = FIXED_NOW;
  const measurements = buildFallingMassMeasurements(now, 0.45);
  const forecast = forecastBodyMass({ measurements, heightCm: null, now });
  assert.equal(forecast.status, "OK");

  const current = forecast.fit.y0;
  // Wie Test 13 (Prognose erreicht -3 kg erst in ~Woche 9) - ein sehr kurzes target_date (2 Wochen)
  // liegt klar davor, die Prognose selbst erreicht das Ziel aber durchaus (innerhalb 26 Wochen).
  const goal = baseGoal({
    type: "body_mass",
    target_value: current - 3,
    target_date: addWeeksIso(now, 2),
    start_value: current,
  });

  const result = evaluateGoal({ goal, current, forecast, priors: PRIORS.bodyMass, now });

  assert.equal(result.status, "BEHIND");
  assert.equal(result.reason, "LATE");
  assert.ok(result.projectedDate != null, "die Prognose erreicht das Ziel durchaus - nur zu spät");
});

test("evaluateGoal: ohne target_date - ON_TRACK, wenn die Prognose innerhalb von 26 Wochen ankommt (§106)", () => {
  const now = FIXED_NOW;
  const measurements = buildFallingMassMeasurements(now, 0.45);
  const forecast = forecastBodyMass({ measurements, heightCm: null, now });
  assert.equal(forecast.status, "OK");

  const current = forecast.fit.y0;
  const goal = baseGoal({ type: "body_mass", target_value: current - 3, target_date: null, start_value: current });

  const result = evaluateGoal({ goal, current, forecast, priors: PRIORS.bodyMass, now });

  assert.equal(result.status, "ON_TRACK");
  assert.ok(result.projectedDate != null);
});

test("evaluateGoal: ohne target_date - BEHIND/BEYOND_HORIZON, wenn das Ziel innerhalb 26 Wochen nie erreicht wird (§106)", () => {
  const now = FIXED_NOW;
  // Sehr flacher, aber korrekt gerichteter Trend: die Sättigungsasymptote (b_eff/λ) liegt unter den
  // geforderten 3 kg - das Ziel wird nie erreicht, unabhängig vom Horizont.
  const measurements = buildFallingMassMeasurements(now, 0.05);
  const forecast = forecastBodyMass({ measurements, heightCm: null, now });
  assert.equal(forecast.status, "OK");

  const current = forecast.fit.y0;
  const goal = baseGoal({ type: "body_mass", target_value: current - 3, target_date: null, start_value: current });

  const result = evaluateGoal({ goal, current, forecast, priors: PRIORS.bodyMass, now });

  assert.equal(result.status, "BEHIND");
  assert.equal(result.reason, "BEYOND_HORIZON");
  assert.equal(result.projectedDate, null);
});

test("evaluateGoal: ACHIEVED sobald der aktuelle Wert das Ziel richtungsbewusst erreicht (§106)", () => {
  const goal = baseGoal({ type: "exercise_e1rm", target_value: 100, start_value: 90 });
  const result = evaluateGoal({ goal, current: 105, forecast: null, priors: PRIORS.novice, now: FIXED_NOW });

  assert.equal(result.status, "ACHIEVED");
  assert.equal(result.progressPercent, 100);
});

test("evaluateGoal: UNKNOWN/NOT_ENOUGH_DATA ohne aktuellen Wert (§106: 'kein aktueller Wert vorhanden')", () => {
  const goal = baseGoal({ type: "exercise_e1rm", target_value: 100, start_value: 90, target_date: null });
  const result = evaluateGoal({ goal, current: null, forecast: null, priors: PRIORS.novice, now: FIXED_NOW });

  assert.equal(result.status, "UNKNOWN");
  assert.equal(result.reason, "NOT_ENOUGH_DATA");
  assert.equal(result.currentValue, null);
});

test("evaluateGoal: exercise_reps unterhalb der Zielvariante -> UNKNOWN/VARIATION_NOT_REACHED mit Rang-Fortschritt (§63/§106)", () => {
  const goal = baseGoal({ type: "exercise_reps", exercise_id: "pull_up", variation_id: "pronated", target_value: 10, start_value: 0 });
  const result = evaluateGoal({
    goal,
    current: 5,
    forecast: null,
    priors: PRIORS.novice,
    now: FIXED_NOW,
    currentVariationRank: 2,
    goalVariationRank: 4,
  });

  assert.equal(result.status, "UNKNOWN");
  assert.equal(result.reason, "VARIATION_NOT_REACHED");
  assert.equal(result.progressPercent, 50);
});

test("evaluateGoal: exercise_reps - eine zahlenmäßig ausreichende Wiederholungszahl in einer leichteren Variante zählt NICHT als ACHIEVED (§63/§106)", () => {
  // Die Rangprüfung muss VOR der ACHIEVED-Prüfung laufen (Review-Ruling Runde 1, Punkt 4): 12 Wdh
  // wären numerisch weit über dem Ziel von 10, wurden hier aber in einer leichteren Variante
  // (Rang 2 von 4) erzielt und dürfen das Ziel deshalb nicht automatisch erreichen.
  const goal = baseGoal({ type: "exercise_reps", exercise_id: "pull_up", variation_id: "pronated", target_value: 10, start_value: 0 });
  const result = evaluateGoal({
    goal,
    current: 12,
    forecast: null,
    priors: PRIORS.novice,
    now: FIXED_NOW,
    currentVariationRank: 2,
    goalVariationRank: 4,
  });

  assert.notEqual(result.status, "ACHIEVED");
  assert.equal(result.status, "UNKNOWN");
  assert.equal(result.reason, "VARIATION_NOT_REACHED");
});

test("evaluateGoal: relative_strength nutzt eine über forecastRelativeStrength kombinierte 26-Wochen-Serie, kein artifizielles e1RM-Mindestband auf der Ratio (§37/§39/§107, Review-Ruling Runde 1 Punkt 1)", () => {
  const now = FIXED_NOW;
  const benchPress = EXERCISES.find((e) => e.id === "dumbbell_bench_press");

  // KH-Bankdrücken steigt über 4 Wochen leicht an (5 Kalendertage, je ein gültiger Satz).
  const setLogs = [20, 20.5, 21, 21.5, 22].map((loadEachKg, weekIndex) => ({
    exercise_id: benchPress.id,
    variation_id: "flat_bench",
    load_each_kg: loadEachKg,
    reps: 8,
    rir: 2,
    technique_score: "good",
    pain_score: "none",
    timestamp: new Date(now - (4 - weekIndex) * WEEK_MS).toISOString(),
  }));
  const exerciseForecast = forecastExercise({
    setLogs,
    exercise: benchPress,
    currentVariationId: "flat_bench",
    level: "novice",
    now,
    horizonWeeks: 26,
  });
  assert.equal(exerciseForecast.status, "OK");

  // Konstantes Körpergewicht - so bleibt die Ratio-Bewegung allein vom e1RM getrieben, was die
  // Prüfung auf ein realistisches (nicht e1RM-artig aufgeblähtes) Band einfacher macht.
  const measurements = buildFallingMassMeasurements(now, 0, 80);
  const bodyMassForecast = forecastBodyMass({ measurements, heightCm: null, now, horizonWeeks: 26 });
  assert.equal(bodyMassForecast.status, "OK");

  const series26 = forecastRelativeStrength({ exerciseForecast, bodyMassForecast, currentBodyMassKg: null });
  assert.ok(series26.length >= 2, "kombinierte Serie muss mindestens 2 Wochenpunkte haben");

  const current = series26[0].value;
  const goal = baseGoal({
    type: "relative_strength",
    exercise_id: "dumbbell_bench_press",
    target_value: current + 0.1,
    start_value: current,
  });

  const result = evaluateGoal({ goal, current, forecast: null, priors: null, now, series26 });

  assert.notEqual(result.status, "UNKNOWN");
  assert.equal(result.status, "ON_TRACK");
  assert.ok(result.currentRatePerWeek > 0, "Rate muss in Zielrichtung (steigend) liegen");
  assert.ok(
    Math.abs(result.currentRatePerWeek - (series26[1].value - series26[0].value)) < 1e-9,
    "currentRatePerWeek muss exakt der erste Wochenschritt der Serie sein",
  );

  // Kein künstliches e1RM-Mindestband (0,5 kg, für kg-Werte gedacht) auf eine ~0,7 große Ratio
  // angewendet - forecastRelativeStrength kombiniert zwei echte kg-Prognosen punktweise, das Band
  // bleibt ratio-typisch schmal statt (wie bei einem direkten fitTrend auf der Ratio) riesig.
  const week1 = series26.find((p) => p.weeksAhead === 1);
  const bandWidth = week1.upper - week1.lower;
  assert.ok(bandWidth < 0.2, `Band bei Woche 1 war ${bandWidth} - sollte deutlich unter der alten 0,5-Artefaktgröße liegen`);
});

test("checkGoalPlausibility: OK, benötigte Rate deutlich unter der Obergrenze (§106)", () => {
  const now = FIXED_NOW;
  const goal = baseGoal({ type: "exercise_e1rm", target_value: 52, start_value: 50, target_date: addWeeksIso(now, 8) });
  const result = checkGoalPlausibility({ goal, current: 50, priors: PRIORS.intermediate, now });

  assert.equal(result.level, "OK");
});

test("checkGoalPlausibility: AMBITIOUS zwischen 70% und 100% der Obergrenze (§106)", () => {
  const now = FIXED_NOW;
  const goal = baseGoal({ type: "exercise_e1rm", target_value: 53.2, start_value: 50, target_date: addWeeksIso(now, 8) });
  const result = checkGoalPlausibility({ goal, current: 50, priors: PRIORS.intermediate, now });

  assert.equal(result.level, "AMBITIOUS");
});

test("checkGoalPlausibility: ohne Zieldatum - OK mit erreichbarem earliestPlausibleDate (§106)", () => {
  const goal = baseGoal({ type: "exercise_e1rm", target_value: 52, start_value: 50, target_date: null });
  const result = checkGoalPlausibility({ goal, current: 50, priors: PRIORS.intermediate, now: FIXED_NOW });

  assert.equal(result.level, "OK");
  assert.ok(result.earliestPlausibleDate != null);
});

test("checkGoalPlausibility: ohne Zieldatum - IMPLAUSIBLE, wenn das Ziel jenseits der Sättigungsasymptote liegt (§106)", () => {
  const goal = baseGoal({ type: "exercise_e1rm", target_value: 70, start_value: 50, target_date: null });
  const result = checkGoalPlausibility({ goal, current: 50, priors: PRIORS.intermediate, now: FIXED_NOW });

  assert.equal(result.level, "IMPLAUSIBLE");
  assert.equal(result.earliestPlausibleDate, null);
});

test("checkGoalPlausibility: löst body_mass-Priors selbst auf (immer PRIORS.bodyMass), auch ohne priors/level (§107, Review-Ruling Runde 1 Punkt 2)", () => {
  const now = FIXED_NOW;
  const goal = baseGoal({ type: "body_mass", target_value: 77, start_value: 80, target_date: addWeeksIso(now, 8) });

  const result = checkGoalPlausibility({ goal, current: 80, now });

  assert.ok(Number.isFinite(result.maxPlausibleRatePerWeek), `maxPlausibleRatePerWeek war ${result.maxPlausibleRatePerWeek}`);
  assert.equal(result.maxPlausibleRatePerWeek, Math.min(PRIORS.bodyMass.maxLossKg, (PRIORS.bodyMass.maxLossPct / 100) * 80));
});

test("checkGoalPlausibility: current == null -> UNKNOWN mit lauter null-Feldern, keine NaN (§106, Review-Ruling Runde 1 Punkt 3)", () => {
  const goal = baseGoal({ type: "exercise_e1rm", target_value: 60, start_value: 50, target_date: addWeeksIso(FIXED_NOW, 8) });
  const result = checkGoalPlausibility({ goal, current: null, priors: PRIORS.novice, now: FIXED_NOW });

  assert.deepEqual(result, { level: "UNKNOWN", requiredRatePerWeek: null, maxPlausibleRatePerWeek: null, earliestPlausibleDate: null });
});

test("checkGoalPlausibility: IMPLAUSIBLE - e1RM 50 -> 70 kg in 4 Wochen, intermediate (§106/§98 Test 15)", () => {
  const now = FIXED_NOW;
  const goal = baseGoal({ type: "exercise_e1rm", target_value: 70, start_value: 50, target_date: addWeeksIso(now, 4) });
  const result = checkGoalPlausibility({ goal, current: 50, priors: PRIORS.intermediate, now });

  assert.equal(result.level, "IMPLAUSIBLE");
  // Jenseits der Sättigungsasymptote nie erreichbar -> null (README akzeptiert alternativ ein
  // Datum nach target_date, aber unser Sättigungsmodell erreicht 70 kg von dieser Rate aus nie).
  assert.equal(result.earliestPlausibleDate, null);
});

test("checkGoalPlausibility: UNSAFE bei Ziel-BMI < 18,5 (§5)", () => {
  const now = FIXED_NOW;
  const goal = baseGoal({ type: "body_mass", target_value: 50, start_value: 60, target_date: null });
  const result = checkGoalPlausibility({ goal, current: 60, priors: PRIORS.bodyMass, heightCm: 170, now });

  assert.equal(result.level, "UNSAFE");
});

test("checkGoalPlausibility: UNSAFE bei Abnahme > 1%/Woche des aktuellen Körpergewichts (§5)", () => {
  const now = FIXED_NOW;
  const goal = baseGoal({ type: "body_mass", target_value: 70, start_value: 80, target_date: addWeeksIso(now, 4) });
  const result = checkGoalPlausibility({ goal, current: 80, priors: PRIORS.bodyMass, heightCm: null, now });

  assert.equal(result.level, "UNSAFE");
});

test("detectAchievedGoals: Klimmzug-Ziel erreicht, Körpergewichtsziel bleibt offen - nur der 7-Tage-Mittelwert zählt (§70/§98 Test 17)", () => {
  const now = FIXED_NOW;
  const repsGoal = baseGoal({ id: "reps-goal", type: "exercise_reps", exercise_id: "pull_up", variation_id: "pronated", target_value: 10, start_value: 0 });
  const massGoal = baseGoal({ id: "mass-goal", type: "body_mass", target_value: 75, start_value: 80 });

  // §98 Test 17: ein geloggter Satz mit 10 Wdh in der Zielvariante erreicht das Reps-Ziel. Für das
  // Körpergewichtsziel dokumentiert dieser Test bewusst die Vertragsbedingung: currentValues trägt
  // den 7-Tage-Mittelwert (hier 75,8 kg, noch über dem Ziel von 75 kg) - eine Einzelwiegung, die
  // zufällig schon unter 75 kg läge, darf hier NIE ankommen (§70), sonst würde das Ziel fälschlich
  // vorzeitig als erreicht markiert.
  const currentValues = { "reps-goal": 10, "mass-goal": 75.8 };

  const results = detectAchievedGoals({ goals: [repsGoal, massGoal], currentValues, now });

  assert.equal(results.length, 1);
  assert.equal(results[0].goalId, "reps-goal");
  assert.ok(typeof results[0].achieved_at === "string" && results[0].achieved_at.length > 0);
});

test("detectAchievedGoals: archivierte/bereits erreichte/nicht offene Ziele werden übersprungen", () => {
  const now = FIXED_NOW;
  const archived = baseGoal({ id: "archived", type: "exercise_e1rm", target_value: 10, start_value: 0, archived_at: new Date(now).toISOString() });
  const alreadyAchieved = baseGoal({ id: "already", type: "exercise_e1rm", target_value: 10, start_value: 0, achieved_at: new Date(now).toISOString() });

  const results = detectAchievedGoals({ goals: [archived, alreadyAchieved], currentValues: { archived: 20, already: 20 }, now });

  assert.equal(results.length, 0);
});

function baseAthlete(overrides) {
  return {
    static: { sex: "male", age: 30, heightCm: 180 },
    body: { massKg: 80 },
    strength: { byExercise: {}, byPattern: {} },
    ...overrides,
  };
}

test("suggestGoals: höchstens `max` Vorschläge, in der in §106 festgelegten Reihenfolge", () => {
  const athlete = baseAthlete({
    strength: {
      byPattern: {
        horizontal_push: { level: "novice", sourceExerciseId: "dumbbell_bench_press", e1rmTotalKg: 52, relativeStrength: 0.65 },
      },
      byExercise: {
        dumbbell_bench_press: { e1rmTotalKg: 52, relativeStrength: 0.65, level: "novice" },
        pull_up: { currentVariationId: "pronated", maxReps28d: 6, level: "novice" },
        push_up: { currentVariationId: "standard", maxReps28d: 15, level: "novice" },
      },
    },
  });

  const result = suggestGoals({ athlete, exercises: [], existingGoals: [], now: FIXED_NOW, max: 3 });

  assert.equal(result.length, 3);
  assert.equal(result[0].rationaleKey, "goals.suggest.nextLevel");
  assert.equal(result[0].exercise_id, "dumbbell_bench_press");
  assert.equal(result[1].rationaleKey, "goals.suggest.bodyweightBench");
  assert.equal(result[2].rationaleKey, "goals.suggest.tenPullups");
  assert.ok(!result.some((s) => s.rationaleKey === "goals.suggest.twentyPushups"), "push_up-Vorschlag hätte den 4. Platz belegt");
});

test("suggestGoals: offene Ziele desselben Typs+Übung werden übersprungen (keine Duplikate)", () => {
  const athlete = baseAthlete({
    strength: {
      byPattern: {
        horizontal_push: { level: "novice", sourceExerciseId: "dumbbell_bench_press", e1rmTotalKg: 52, relativeStrength: 0.65 },
      },
      byExercise: {
        dumbbell_bench_press: { e1rmTotalKg: 52, relativeStrength: 0.65, level: "novice" },
        pull_up: { currentVariationId: "pronated", maxReps28d: 6, level: "novice" },
        push_up: { currentVariationId: "standard", maxReps28d: 15, level: "novice" },
      },
    },
  });

  const existingGoals = [
    baseGoal({ id: "existing", type: "exercise_e1rm", exercise_id: "dumbbell_bench_press", target_value: 60, start_value: 50 }),
  ];

  const result = suggestGoals({ athlete, exercises: [], existingGoals, now: FIXED_NOW, max: 3 });

  assert.equal(result.length, 3);
  assert.ok(!result.some((s) => s.type === "exercise_e1rm" && s.exercise_id === "dumbbell_bench_press"), "Duplikat hätte übersprungen werden müssen");
  assert.deepEqual(
    result.map((s) => s.rationaleKey),
    ["goals.suggest.bodyweightBench", "goals.suggest.tenPullups", "goals.suggest.twentyPushups"],
  );
});

test("suggestGoals: leeres Athletenmodell liefert keine Vorschläge", () => {
  const athlete = baseAthlete({});
  const result = suggestGoals({ athlete, exercises: [], existingGoals: [], now: FIXED_NOW, max: 3 });
  assert.deepEqual(result, []);
});

test("bestRepsForGoalVariation: Zielvariante oder schwerere Sprosse zählt, leichtere nicht (§106/§63)", () => {
  const pullUp = EXERCISES.find((e) => e.id === "pull_up");
  const now = new Date(2026, 8, 23, 12);
  const log = (variation_id, reps, daysAgo) => ({
    exercise_id: "pull_up",
    variation_id,
    reps,
    technique_score: "good",
    pain_score: "none",
    timestamp: new Date(now.getTime() - daysAgo * DAY_MS).toISOString(),
  });

  // 12 Wdh in der schwereren Sprosse (progression_3, Rang 5) zählen für ein "pronated"-Ziel (Rang 4).
  assert.equal(
    bestRepsForGoalVariation({ setLogs: [log("pronated", 6, 3), log("progression_3", 12, 2)], exercise: pullUp, variationId: "pronated", now }),
    12,
  );
  // 15 Wdh in einer leichteren Sprosse (base, Rang 2) zählen nicht.
  assert.equal(
    bestRepsForGoalVariation({ setLogs: [log("base", 15, 2), log("pronated", 7, 1)], exercise: pullUp, variationId: "pronated", now }),
    7,
  );
  assert.equal(bestRepsForGoalVariation({ setLogs: [log("base", 15, 2)], exercise: pullUp, variationId: "pronated", now }), null);
  // Außerhalb des 28-Tage-Fensters zählt nicht.
  assert.equal(bestRepsForGoalVariation({ setLogs: [log("pronated", 9, 40)], exercise: pullUp, variationId: "pronated", now }), null);
});

// ---- Zielrichtung / §5 ohne aktuellen Wert (Final-Review C1) --------------------------------

test("deriveGoalDirection: Abnehmziel unter aktuellem Wert -> down; body_mass ohne Wert -> unbekannt, Kraftziele -> up (§106)", () => {
  assert.equal(deriveGoalDirection({ type: "body_mass", target_value: 80, current: 85 }), "down");
  assert.equal(deriveGoalDirection({ type: "body_mass", target_value: 90, current: 85 }), "up");
  assert.equal(deriveGoalDirection({ type: "body_mass", target_value: 80, current: null }), null);
  assert.equal(deriveGoalDirection({ type: "exercise_e1rm", target_value: 60, current: null }), "up");
});

test("detectAchievedGoals/evaluateGoal: neuer Nutzer ohne Messung, Abnehmziel mit gespeicherter Richtung - erste Wiegung über dem Ziel ist NICHT erreicht (§106, §70)", () => {
  const now = FIXED_NOW;
  // Anlegen: kein 7-Tage-Mittel, current fällt auf den Profilwert 85 zurück -> direction "down".
  const direction = deriveGoalDirection({ type: "body_mass", target_value: 80, current: 85 });
  const goal = baseGoal({ id: "loss", type: "body_mass", target_value: 80, start_value: 85, direction });

  const results = detectAchievedGoals({ goals: [goal], currentValues: { loss: 85 }, now });
  assert.equal(results.length, 0);

  const evaluation = evaluateGoal({ goal, current: 85, forecast: null, priors: PRIORS.bodyMass, now });
  assert.notEqual(evaluation.status, "ACHIEVED");
  assert.equal(evaluation.direction, "down");
});

test("detectAchievedGoals/evaluateGoal: Alt-Körpergewichtsziel ohne direction und ohne start_value - Richtung unbekannt, nie ACHIEVED (§106)", () => {
  const now = FIXED_NOW;
  const legacy = baseGoal({ id: "legacy", type: "body_mass", target_value: 80, start_value: null });

  assert.equal(goalDirection(legacy), null);
  assert.equal(detectAchievedGoals({ goals: [legacy], currentValues: { legacy: 85 }, now }).length, 0);
  const evaluation = evaluateGoal({ goal: legacy, current: 85, forecast: null, priors: PRIORS.bodyMass, now });
  assert.equal(evaluation.status, "UNKNOWN");
});

test("goalDirection: Altziel ohne direction, aber mit start_value - bisheriger Vergleich target vs. start (§106)", () => {
  const legacyLoss = baseGoal({ type: "body_mass", target_value: 75, start_value: 80 });
  const legacyGain = baseGoal({ type: "body_mass", target_value: 85, start_value: 80 });
  assert.equal(goalDirection(legacyLoss), "down");
  assert.equal(goalDirection(legacyGain), "up");
  // Legacy-Abnehmziel wird weiterhin korrekt erreicht.
  assert.equal(detectAchievedGoals({ goals: [{ ...legacyLoss, id: "l" }], currentValues: { l: 74.8 }, now: FIXED_NOW }).length, 1);
});

test("checkGoalPlausibility: UNSAFE (Ziel-BMI < 18,5) bleibt blockiert, auch wenn current == null (§5)", () => {
  const goal = baseGoal({ type: "body_mass", target_value: 45, start_value: null, target_date: null });
  const result = checkGoalPlausibility({ goal, current: null, heightCm: 180, now: FIXED_NOW });
  assert.equal(result.level, "UNSAFE");

  const safe = checkGoalPlausibility({ goal: { ...goal, target_value: 75 }, current: null, heightCm: 180, now: FIXED_NOW });
  assert.equal(safe.level, "UNKNOWN");
});
