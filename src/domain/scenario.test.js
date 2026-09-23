import { test } from "node:test";
import assert from "node:assert/strict";
import { buildScenario } from "./scenario.js";
import { EXERCISES } from "../data/exercises.js";

// README §107 „Szenario 'Wenn du so weitermachst'" (26 Wochen, 4-Wochen-Blöcke, nur Bereiche,
// Rate b·min(1, Adherence_28d/0,8), Meilensteine max. 6 als Wochenbereich, Unterdrückung bei
// Konfidenz LOW / Adherence < 60% / PLATEAU_SUSPECTED §53), §98 Test 16, §106 Zielmodell, §58
// Adherence Score. buildScenario ist pure - Fixtures bauen die für forecast.js/goals.js typische
// Fit-/Forecast-Form direkt nach, ohne selbst durch fitTrend/setLogs zu gehen (Determinismus).

const FIXED_NOW = new Date(2026, 5, 15);

function fit({ y0, slopePerWeek, residualStd = 0.5, spanWeeks = 6, n = 5 }) {
  return { status: "OK", y0, slopePerWeek, residualStd, spanWeeks, n };
}

function exerciseForecast({ kind, y0, slopePerWeek, confidence = "MEDIUM", nextVariation = null, residualStd, spanWeeks }) {
  return { status: "OK", kind, confidence, fit: fit({ y0, slopePerWeek, residualStd, spanWeeks }), nextVariation };
}

function bodyMassForecast({ y0, slopePerWeek, confidence = "MEDIUM", residualStd, spanWeeks }) {
  return { status: "OK", confidence, fit: fit({ y0, slopePerWeek, residualStd, spanWeeks }) };
}

function baseAthlete(overrides = {}) {
  return {
    static: { heightCm: 180, sex: "male", age: 30 },
    body: { massKg: 90, mass7dAvgKg: 90 },
    strength: { byExercise: {}, byPattern: {}, overallLevel: "novice" },
    ...overrides,
  };
}

test("buildScenario: SUPPRESSED bei Konfidenz LOW über alle Serien (§107/§98 Test 16 Fall A)", () => {
  const result = buildScenario({
    forecasts: {
      byExercise: {
        dumbbell_bench_press: exerciseForecast({ kind: "e1rm", y0: 50, slopePerWeek: 0.5, confidence: "LOW" }),
      },
      bodyMass: null,
    },
    goals: [],
    athlete: baseAthlete(),
    exercises: EXERCISES,
    adherence28d: 0.9,
    plateauSuspected: false,
    now: FIXED_NOW,
  });

  assert.equal(result.status, "SUPPRESSED");
  assert.equal(result.reason, "LOW_CONFIDENCE");
  assert.deepEqual(result.buckets, []);
  assert.deepEqual(result.milestones, []);
  assert.equal(result.horizonWeeks, 26);
});

test("buildScenario: SUPPRESSED bei Adherence_28d = 50% (§107/§58/§98 Test 16 Fall B)", () => {
  const result = buildScenario({
    forecasts: {
      byExercise: {
        dumbbell_bench_press: exerciseForecast({ kind: "e1rm", y0: 50, slopePerWeek: 0.5, confidence: "HIGH" }),
      },
      bodyMass: bodyMassForecast({ y0: 90, slopePerWeek: -0.3, confidence: "HIGH" }),
    },
    goals: [],
    athlete: baseAthlete(),
    exercises: EXERCISES,
    adherence28d: 0.5,
    plateauSuspected: false,
    now: FIXED_NOW,
  });

  assert.equal(result.status, "SUPPRESSED");
  assert.equal(result.reason, "LOW_ADHERENCE");
});

test("buildScenario: Adherence null zählt als 0 -> ebenfalls LOW_ADHERENCE (§58)", () => {
  const result = buildScenario({
    forecasts: { byExercise: {}, bodyMass: null },
    goals: [],
    athlete: baseAthlete(),
    exercises: EXERCISES,
    adherence28d: null,
    now: FIXED_NOW,
  });

  assert.equal(result.status, "SUPPRESSED");
  assert.equal(result.reason, "LOW_ADHERENCE");
  assert.equal(result.adherenceFactor, 0);
});

test("buildScenario: SUPPRESSED bei PLATEAU_SUSPECTED (§53)", () => {
  const result = buildScenario({
    forecasts: {
      byExercise: {
        dumbbell_bench_press: exerciseForecast({ kind: "e1rm", y0: 50, slopePerWeek: 0.5, confidence: "HIGH" }),
      },
      bodyMass: null,
    },
    goals: [],
    athlete: baseAthlete(),
    exercises: EXERCISES,
    adherence28d: 0.9,
    plateauSuspected: true,
    now: FIXED_NOW,
  });

  assert.equal(result.status, "SUPPRESSED");
  assert.equal(result.reason, "PLATEAU");
});

test("buildScenario: adherenceFactor = min(1, a/0,8) - 0,6 -> 0,75, 0,9 -> 1 (§58)", () => {
  const forecasts = {
    byExercise: { dumbbell_bench_press: exerciseForecast({ kind: "e1rm", y0: 50, slopePerWeek: 0.5, confidence: "HIGH" }) },
    bodyMass: null,
  };
  const athlete = baseAthlete();

  const at60 = buildScenario({ forecasts, goals: [], athlete, exercises: EXERCISES, adherence28d: 0.6, now: FIXED_NOW });
  assert.equal(at60.status, "OK");
  assert.ok(Math.abs(at60.adherenceFactor - 0.75) < 1e-9);

  const at90 = buildScenario({ forecasts, goals: [], athlete, exercises: EXERCISES, adherence28d: 0.9, now: FIXED_NOW });
  assert.equal(at90.status, "OK");
  assert.equal(at90.adherenceFactor, 1);
});

test("buildScenario: Buckets enthalten nur lower/upper (kein value) für genau die 7 Stützstellen 4/8/12/16/20/24/26 (§107)", () => {
  const result = buildScenario({
    forecasts: {
      byExercise: { dumbbell_bench_press: exerciseForecast({ kind: "e1rm", y0: 50, slopePerWeek: 0.5, confidence: "HIGH" }) },
      bodyMass: bodyMassForecast({ y0: 90, slopePerWeek: -0.3, confidence: "HIGH" }),
    },
    goals: [],
    athlete: baseAthlete(),
    exercises: EXERCISES,
    adherence28d: 1,
    now: FIXED_NOW,
  });

  assert.equal(result.status, "OK");
  assert.deepEqual(
    result.buckets.map((b) => b.weeksAhead),
    [4, 8, 12, 16, 20, 24, 26],
  );

  for (const bucket of result.buckets) {
    assert.ok(bucket.byKey["exercise:dumbbell_bench_press"]);
    assert.ok(bucket.byKey.bodyMass);
    assert.ok(bucket.byKey.bmi, "bmi-Key muss vorhanden sein, da heightCm bekannt ist");
    for (const range of Object.values(bucket.byKey)) {
      assert.deepEqual(Object.keys(range).sort(), ["lower", "upper"]);
    }
  }
});

test("buildScenario: eine mit Adherence 0,75 skalierte Serie wächst langsamer als dieselbe mit Adherence 1,0 (§58)", () => {
  const forecasts = {
    byExercise: { dumbbell_bench_press: exerciseForecast({ kind: "e1rm", y0: 50, slopePerWeek: 0.4, confidence: "HIGH" }) },
    bodyMass: null,
  };
  const athlete = baseAthlete();

  const full = buildScenario({ forecasts, goals: [], athlete, exercises: EXERCISES, adherence28d: 1.0, now: FIXED_NOW });
  const damped = buildScenario({ forecasts, goals: [], athlete, exercises: EXERCISES, adherence28d: 0.6, now: FIXED_NOW });

  const midpoint = (range) => (range.lower + range.upper) / 2;
  const lastBucketFull = full.buckets.at(-1).byKey["exercise:dumbbell_bench_press"];
  const lastBucketDamped = damped.buckets.at(-1).byKey["exercise:dumbbell_bench_press"];

  const growthFull = midpoint(lastBucketFull) - 50;
  const growthDamped = midpoint(lastBucketDamped) - 50;

  assert.ok(growthFull > 0, "unskalierte Serie muss wachsen");
  assert.ok(growthDamped > 0, "gedämpfte Serie muss ebenfalls wachsen (nur langsamer)");
  assert.ok(growthDamped < growthFull, "gedämpfte Serie darf nie schneller wachsen als die unskalierte (§58)");
});

test("buildScenario: Meilensteine sind Wochenbereiche, sortiert nach earliest, maximal 6 (§107)", () => {
  const athlete = baseAthlete({
    strength: {
      overallLevel: "novice",
      byPattern: {},
      byExercise: {
        dumbbell_bench_press: { level: "novice", relativeStrength: 0.4 },
        push_up: { level: "untrained", maxReps28d: 4, currentVariationId: "standard" },
      },
    },
  });

  const goals = [
    {
      goal: {
        id: "goal-mass",
        type: "body_mass",
        target_value: 85,
        start_value: 90,
        exercise_id: null,
        achieved_at: null,
        archived_at: null,
      },
    },
    {
      goal: {
        id: "goal-bench",
        type: "exercise_e1rm",
        target_value: 60,
        start_value: 50,
        exercise_id: "dumbbell_bench_press",
        achieved_at: null,
        archived_at: null,
      },
    },
    // Bereits erreichtes/archiviertes Ziel darf keinen Meilenstein erzeugen.
    {
      goal: {
        id: "goal-achieved",
        type: "exercise_e1rm",
        target_value: 55,
        start_value: 50,
        exercise_id: "dumbbell_bench_press",
        achieved_at: "2026-01-01T00:00:00.000Z",
        archived_at: null,
      },
    },
  ];

  const result = buildScenario({
    forecasts: {
      byExercise: {
        dumbbell_bench_press: exerciseForecast({ kind: "e1rm", y0: 50, slopePerWeek: 0.5, confidence: "HIGH" }),
        push_up: exerciseForecast({
          kind: "reps",
          y0: 4,
          slopePerWeek: 2,
          confidence: "HIGH",
          nextVariation: { variationId: "progression_1", targetReps: 15, weeks: { earliest: 5, latest: 7 }, atTopRung: false },
        }),
      },
      bodyMass: bodyMassForecast({ y0: 95, slopePerWeek: -0.9, confidence: "HIGH" }),
    },
    goals,
    athlete,
    exercises: EXERCISES,
    adherence28d: 1,
    now: FIXED_NOW,
  });

  assert.equal(result.status, "OK");
  assert.ok(result.milestones.length <= 6, "maximal 6 Meilensteine (§107)");
  assert.ok(result.milestones.length > 0);

  // Sortiert nach earliest, keine absteigenden Sprünge.
  for (let i = 1; i < result.milestones.length; i++) {
    assert.ok(result.milestones[i].weekRange.earliest >= result.milestones[i - 1].weekRange.earliest);
  }

  for (const milestone of result.milestones) {
    assert.ok(["goal", "level", "relative", "reps", "bmi"].includes(milestone.kind));
    assert.ok(typeof milestone.weekRange.earliest === "number");
    assert.ok(milestone.weekRange.latest === null || typeof milestone.weekRange.latest === "number");
    assert.ok(milestone.labelKey.startsWith("scenario.milestone."));
  }

  assert.ok(
    !result.milestones.some((m) => m.kind === "goal" && m.params.goalId === "goal-achieved"),
    "ein bereits erreichtes Ziel darf keinen Meilenstein erzeugen",
  );
});

test("buildScenario: relative_strength-Ziele erzeugen keinen Meilenstein (kein eigener Serien-Key, §107)", () => {
  const athlete = baseAthlete({
    strength: {
      overallLevel: "novice",
      byPattern: {},
      byExercise: { dumbbell_bench_press: { level: "novice", relativeStrength: 0.4 } },
    },
  });

  const goals = [
    {
      goal: {
        id: "goal-relative",
        type: "relative_strength",
        target_value: 1.0,
        start_value: 0.4,
        exercise_id: "dumbbell_bench_press",
        achieved_at: null,
        archived_at: null,
      },
    },
  ];

  const result = buildScenario({
    forecasts: {
      byExercise: { dumbbell_bench_press: exerciseForecast({ kind: "e1rm", y0: 50, slopePerWeek: 0.5, confidence: "HIGH" }) },
      bodyMass: null,
    },
    goals,
    athlete,
    exercises: EXERCISES,
    adherence28d: 1,
    now: FIXED_NOW,
  });

  assert.equal(result.status, "OK");
  assert.ok(!result.milestones.some((m) => m.params?.goalId === "goal-relative"));
});

test("buildScenario: ohne heightCm entfällt der bmi-Key, obwohl die Körpergewichtsserie enthalten ist (§107)", () => {
  const athlete = baseAthlete({ static: { heightCm: null, sex: "male", age: 30 } });
  const result = buildScenario({
    forecasts: { byExercise: {}, bodyMass: bodyMassForecast({ y0: 90, slopePerWeek: -0.3, confidence: "HIGH" }) },
    goals: [],
    athlete,
    exercises: EXERCISES,
    adherence28d: 1,
    now: FIXED_NOW,
  });

  assert.equal(result.status, "OK");
  assert.ok(result.buckets[0].byKey.bodyMass);
  assert.ok(!result.buckets[0].byKey.bmi);
});

test("buildScenario: übernimmt den §107-Deckel der e1RM-Prognose (forecast.ceiling) auch in der 26-Wochen-Serie (Final-Review M7)", () => {
  const forecast = { ...exerciseForecast({ kind: "e1rm", y0: 50, slopePerWeek: 1 }), ceiling: 52 };
  const result = buildScenario({
    forecasts: { byExercise: { dumbbell_bench_press: forecast }, bodyMass: null },
    goals: [],
    athlete: baseAthlete(),
    exercises: EXERCISES,
    adherence28d: 0.9,
    plateauSuspected: false,
    now: FIXED_NOW,
  });

  assert.equal(result.status, "OK");
  for (const bucket of result.buckets) {
    assert.ok(bucket.byKey["exercise:dumbbell_bench_press"].upper <= 52, `Woche ${bucket.weeksAhead} über dem Deckel`);
  }
});
