import { test } from "node:test";
import assert from "node:assert/strict";
import {
  GOAL_TYPES,
  GOAL_STATUS,
  evaluateGoal,
  checkGoalPlausibility,
  detectAchievedGoals,
  suggestGoals,
} from "./goals.js";
import { fitTrend, forecastBodyMass, PRIORS } from "./forecast.js";
import { toLocalDateString } from "./date.js";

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

test("GOAL_TYPES/GOAL_STATUS: die vier Zieltypen und fünf Status aus §106", () => {
  assert.deepEqual(GOAL_TYPES, ["body_mass", "exercise_e1rm", "exercise_reps", "relative_strength"]);
  assert.deepEqual(GOAL_STATUS, ["ACHIEVED", "AHEAD", "ON_TRACK", "BEHIND", "UNKNOWN"]);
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

test("evaluateGoal: relative_strength wird wie eine e1RM-Prognose ausgewertet, current = Gesamtlast-e1RM ÷ Körpergewicht (§37/§39)", () => {
  const now = FIXED_NOW;
  // Simuliert eine relative-Kraft-Zeitreihe, wie sie in der Praxis aus
  // strengthState.js (e1rmTotalKg / massKg, §37/§39) entstünde - hier direkt als Punktreihe, um
  // evaluateGoal isoliert vom Athletenmodell zu testen.
  const values = [0.8, 0.83, 0.86, 0.89, 0.92];
  const points = values.map((value, weekIndex) => ({ t: now - (4 - weekIndex) * WEEK_MS, value }));
  const fit = fitTrend(points, now);
  assert.equal(fit.status, "OK");

  const forecast = { status: "OK", fit };
  const current = fit.y0;
  const goal = baseGoal({ type: "relative_strength", exercise_id: "dumbbell_bench_press", target_value: 1.0, start_value: 0.8 });

  const result = evaluateGoal({ goal, current, forecast, priors: PRIORS.novice, now });

  assert.equal(result.status, "ON_TRACK");
  assert.ok(result.currentRatePerWeek > 0, "Rate muss in Zielrichtung (steigend) begrenzt sein");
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
