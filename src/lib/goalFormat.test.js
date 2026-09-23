import { test } from "node:test";
import assert from "node:assert/strict";
import { formatWeekRange, milestoneMetricKey, formatGoalRate } from "./goalFormat.js";

// Minimaler t()-Ersatz: gibt Key + Parameter zurück, damit die Auswahl des Keys prüfbar ist.
const t = (key, params = {}) => `${key}${Object.keys(params).length ? JSON.stringify(params) : ""}`;

test("formatWeekRange: Bereich, gleiche Woche und offenes Ende (latest null)", () => {
  assert.equal(formatWeekRange({ earliest: 4, latest: 6 }, t), 'scenario.weekRange{"earliest":4,"latest":6}');
  assert.equal(formatWeekRange({ earliest: 5, latest: 5 }, t), 'scenario.week{"week":5}');
  assert.equal(formatWeekRange({ earliest: 9, latest: null }, t), 'scenario.weekFrom{"earliest":9}');
  assert.equal(formatWeekRange({ earliest: 3.6, latest: 7.2 }, t), 'scenario.weekRange{"earliest":4,"latest":7}');
});

test("milestoneMetricKey: ordnet Meilensteine der Kennzahl zu (bodyMass | bmi | exercise:<id>)", () => {
  const goalsById = {
    g1: { id: "g1", type: "body_mass", exercise_id: null },
    g2: { id: "g2", type: "exercise_e1rm", exercise_id: "dumbbell_bench_press" },
  };
  assert.equal(milestoneMetricKey({ kind: "bmi", params: { bmi: 25 } }, goalsById), "bmi");
  assert.equal(milestoneMetricKey({ kind: "goal", params: { goalId: "g1" } }, goalsById), "bodyMass");
  assert.equal(milestoneMetricKey({ kind: "goal", params: { goalId: "g2" } }, goalsById), "exercise:dumbbell_bench_press");
  assert.equal(milestoneMetricKey({ kind: "goal", params: { goalId: "unknown", type: "body_mass" } }, {}), "bodyMass");
  assert.equal(milestoneMetricKey({ kind: "reps", params: { exerciseId: "push_up", reps: 15 } }), "exercise:push_up");
  assert.equal(milestoneMetricKey({ kind: "level", params: { exerciseId: "dumbbell_row" } }), "exercise:dumbbell_row");
});

test("formatGoalRate: Einheit je Zieltyp, null bleibt null", () => {
  const tr = (key) => ({ "forecast.perWeek": "Wo", "forecast.unitReps": "Wdh" })[key];
  assert.equal(formatGoalRate("body_mass", -0.4, tr, "de"), "−0,4 kg/Wo");
  assert.equal(formatGoalRate("exercise_e1rm", 1.2, tr, "de"), "+1,2 kg/Wo");
  assert.equal(formatGoalRate("exercise_reps", 0.9, tr, "de"), "+0,9 Wdh/Wo");
  assert.equal(formatGoalRate("relative_strength", 0.02, tr, "de"), "+0,02/Wo");
  assert.equal(formatGoalRate("body_mass", null, tr, "de"), null);
});
