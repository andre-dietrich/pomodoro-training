import { test } from "node:test";
import assert from "node:assert/strict";
import { getStrengthState } from "./strengthState.js";
import { EXERCISES } from "../../data/exercises.js";

const now = new Date("2026-09-23T08:00:00+02:00");
const DAY_MS = 24 * 60 * 60 * 1000;
const staticInfo = { sex: "male", age: 30 };

let nextId = 1;

function daysAgoIso(daysAgo) {
  return new Date(now.getTime() - daysAgo * DAY_MS).toISOString();
}

function setLog({
  exerciseId,
  variationId = "standard",
  load_each_kg = null,
  total_external_load_kg = null,
  reps,
  rir = 2,
  technique = "good",
  pain = "none",
  daysAgo = 1,
  sessionId = "s-a",
}) {
  return {
    id: `log-${nextId++}`,
    session_id: sessionId,
    exercise_id: exerciseId,
    variation_id: variationId,
    load_each_kg,
    total_external_load_kg,
    reps,
    rir,
    technique_score: technique,
    pain_score: pain,
    timestamp: daysAgoIso(daysAgo),
  };
}

const normalSession = { id: "s-a", day_type: "A" };
const body80 = { massKg: 80 };

test("getStrengthState: leere Logs -> leere Maps, overallLevel null", () => {
  const state = getStrengthState({
    setLogs: [],
    sessions: [],
    benchmarks: [],
    exercises: EXERCISES,
    body: { massKg: null },
    static: staticInfo,
    now,
  });
  assert.deepEqual(state, { byExercise: {}, byPattern: {}, overallLevel: null });
});

test("getStrengthState: nur gültige Sätze fließen ins beste e1RM ein (§65)", () => {
  const setLogs = [
    setLog({ exerciseId: "dumbbell_bench_press", load_each_kg: 100, reps: 6, technique: "failed" }),
    setLog({ exerciseId: "dumbbell_bench_press", load_each_kg: 100, reps: 6, pain: "severe" }),
    setLog({ exerciseId: "dumbbell_bench_press", load_each_kg: 20, reps: 8 }),
  ];
  const state = getStrengthState({
    setLogs,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: body80,
    static: staticInfo,
    now,
  });
  const exercise = state.byExercise.dumbbell_bench_press;
  assert.equal(exercise.bestSet.load_each_kg, 20);
  assert.equal(exercise.bestSet.reps, 8);
});

test("getStrengthState: Sätze aus Deload-Sessions werden ausgeschlossen (§55)", () => {
  const setLogs = [
    setLog({ exerciseId: "dumbbell_bench_press", load_each_kg: 100, reps: 6, sessionId: "s-deload" }),
    setLog({ exerciseId: "dumbbell_bench_press", load_each_kg: 20, reps: 8, sessionId: "s-a" }),
  ];
  const sessions = [normalSession, { id: "s-deload", day_type: "deload" }];
  const state = getStrengthState({
    setLogs,
    sessions,
    benchmarks: [],
    exercises: EXERCISES,
    body: body80,
    static: staticInfo,
    now,
  });
  const exercise = state.byExercise.dumbbell_bench_press;
  assert.equal(exercise.bestSet.load_each_kg, 20);
  assert.equal(exercise.bestSet.reps, 8);
});

test("getStrengthState: 3-10 Wdh werden bevorzugt, selbst gegen ein höheres rohes e1RM außerhalb des Bereichs (§38)", () => {
  const setLogs = [
    // 15 Wdh, hohes rohes e1RM (30kg -> 45kg), aber außerhalb 3-10
    setLog({ exerciseId: "dumbbell_bench_press", load_each_kg: 30, reps: 15 }),
    // 5 Wdh, niedrigeres rohes e1RM (20kg -> 23.33kg), aber innerhalb 3-10 -> muss gewinnen
    setLog({ exerciseId: "dumbbell_bench_press", load_each_kg: 20, reps: 5 }),
  ];
  const state = getStrengthState({
    setLogs,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: body80,
    static: staticInfo,
    now,
  });
  const exercise = state.byExercise.dumbbell_bench_press;
  assert.equal(exercise.bestSet.reps, 5);
  assert.ok(Math.abs(exercise.e1rmEachKg - 23.333333333333332) < 1e-9);
});

test("getStrengthState: ohne Sätze im 3-10-Bereich fällt es auf den besten beliebigen gültigen Satz zurück, Konfidenz LOW (§38)", () => {
  const setLogs = [setLog({ exerciseId: "dumbbell_bench_press", load_each_kg: 30, reps: 15 })];
  const state = getStrengthState({
    setLogs,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: body80,
    static: staticInfo,
    now,
  });
  const exercise = state.byExercise.dumbbell_bench_press;
  assert.equal(exercise.bestSet.reps, 15);
  assert.equal(exercise.e1rmConfidence, "LOW");
});

test("getStrengthState: e1rmConfidence wird über trendConfidence aus der Anzahl der 3-10-Wdh-Sätze abgeleitet", () => {
  const setLogs = [1, 2, 3, 4].map((i) =>
    setLog({ exerciseId: "dumbbell_bench_press", load_each_kg: 20, reps: 8, daysAgo: i }),
  );
  const state = getStrengthState({
    setLogs,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: body80,
    static: staticInfo,
    now,
  });
  assert.equal(state.byExercise.dumbbell_bench_press.e1rmConfidence, "MEDIUM");
});

test("getStrengthState: Gesamtlast = 2x e1rmEachKg bei external_each_hand (§37)", () => {
  const setLogs = [setLog({ exerciseId: "dumbbell_bench_press", load_each_kg: 20, reps: 8 })];
  const state = getStrengthState({
    setLogs,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: body80,
    static: staticInfo,
    now,
  });
  const exercise = state.byExercise.dumbbell_bench_press;
  assert.ok(Math.abs(exercise.e1rmTotalKg - exercise.e1rmEachKg * 2) < 1e-9);
});

test("getStrengthState: Gesamtlast = 1x e1rmEachKg bei external_total (§37)", () => {
  const setLogs = [setLog({ exerciseId: "goblet_squat", load_each_kg: 30, reps: 8 })];
  const state = getStrengthState({
    setLogs,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: body80,
    static: staticInfo,
    now,
  });
  const exercise = state.byExercise.goblet_squat;
  assert.equal(exercise.e1rmTotalKg, exercise.e1rmEachKg);
});

test("getStrengthState: relative Kraft 55/80 = 0,6875 (§39)", () => {
  // externalTotal: e1RM = 50 * (1 + 3/30) = 55, e1rmTotalKg = 55 (x1 bei external_total)
  const setLogs = [setLog({ exerciseId: "goblet_squat", load_each_kg: 50, reps: 3 })];
  const state = getStrengthState({
    setLogs,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: body80,
    static: staticInfo,
    now,
  });
  const exercise = state.byExercise.goblet_squat;
  assert.ok(Math.abs(exercise.e1rmTotalKg - 55) < 1e-9);
  assert.ok(Math.abs(exercise.relativeStrength - 0.6875) < 1e-9);
});

test("getStrengthState: total_external_load_kg wird nie gelesen - load_each_kg ist immer die Einheitslast (§37, Review-Ruling)", () => {
  // Writer-Ruling: load_each_kg ist die vom Nutzer eingegebene Einheitslast (auch bei
  // external_total), total_external_load_kg ein (aktuell fehlerhaftes) Writer-Duplikat - hier
  // absichtlich auf einen falschen/irreführenden Wert (40) gesetzt, der NICHT ins Ergebnis
  // einfließen darf.
  const setLogs = [
    setLog({ exerciseId: "goblet_squat", load_each_kg: 20, total_external_load_kg: 40, reps: 8 }),
  ];
  const state = getStrengthState({
    setLogs,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: body80,
    static: staticInfo,
    now,
  });
  const exercise = state.byExercise.goblet_squat;
  // e1RM = 20 * (1 + 8/30) ≈ 25.33; external_total -> e1rmTotalKg = e1rmEachKg (x1), NICHT
  // aus total_external_load_kg (das würde ≈ 50.67 ergeben)
  assert.ok(Math.abs(exercise.e1rmEachKg - 25.333333333333332) < 1e-9);
  assert.ok(Math.abs(exercise.e1rmTotalKg - 25.333333333333332) < 1e-9);
  assert.equal(exercise.bestSet.load_each_kg, 20);
});

test("getStrengthState: relativeStrength ist null ohne bekannte Körpermasse (§39)", () => {
  const setLogs = [setLog({ exerciseId: "goblet_squat", load_each_kg: 50, reps: 3 })];
  const state = getStrengthState({
    setLogs,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: { massKg: null },
    static: staticInfo,
    now,
  });
  assert.equal(state.byExercise.goblet_squat.relativeStrength, null);
});

test("getStrengthState: RIR-adjustiertes e1RM nur für rir <= 3, sonst Rückfall auf reguläres e1RM (§38)", () => {
  const lowRir = [setLog({ exerciseId: "dumbbell_bench_press", load_each_kg: 20, reps: 8, rir: 1 })];
  const highRir = [setLog({ exerciseId: "dumbbell_bench_press", load_each_kg: 20, reps: 8, rir: 5 })];

  const stateLowRir = getStrengthState({
    setLogs: lowRir,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: body80,
    static: staticInfo,
    now,
  });
  const stateHighRir = getStrengthState({
    setLogs: highRir,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: body80,
    static: staticInfo,
    now,
  });

  const bestLowRir = stateLowRir.byExercise.dumbbell_bench_press.bestSet;
  const bestHighRir = stateHighRir.byExercise.dumbbell_bench_press.bestSet;

  // rir=1 -> (reps+rir) als "virtuelle" Wiederholungen: 20 * (1 + 9/30) = 26
  assert.ok(Math.abs(bestLowRir.e1rmRirAdjustedKg - 26) < 1e-9);
  // rir=5 -> Rückfall auf reguläres e1RM (20 * (1 + 8/30))
  assert.ok(Math.abs(bestHighRir.e1rmRirAdjustedKg - (20 * (1 + 8 / 30))) < 1e-9);
});

test("getStrengthState: pull_up hat kein kg-e1RM (§41), aber maxReps28d und aktuelle Variante", () => {
  const setLogs = [
    // andere (leichtere, stark assistierte) Variante als die zuletzt trainierte - darf NICHT in
    // maxReps28d/Klassifikation der aktuellen Variante einfließen (§31/§103, Review-Fix Runde 1)
    setLog({ exerciseId: "pull_up", variationId: "regression", reps: 15, daysAgo: 10 }),
    setLog({ exerciseId: "pull_up", variationId: "base", reps: 8, daysAgo: 5 }),
    // zuletzt trainierte Variante (bestimmt currentVariationId/variationRank UND maxReps28d), rank 4
    // (kein Assist-Deckel)
    setLog({ exerciseId: "pull_up", variationId: "pronated", reps: 10, load_each_kg: 5, daysAgo: 1 }),
  ];
  const state = getStrengthState({
    setLogs,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: body80,
    static: staticInfo,
    now,
  });
  const exercise = state.byExercise.pull_up;
  assert.equal(exercise.e1rmEachKg, null);
  assert.equal(exercise.e1rmTotalKg, null);
  assert.equal(exercise.relativeStrength, null);
  assert.equal(exercise.bestSet, null);
  assert.equal(exercise.e1rmConfidence, null);
  // maxReps28d zählt NUR die aktuelle Variante ("pronated", 10 Wdh) - nicht die 15 Wdh aus der
  // leichteren "regression"-Variante.
  assert.equal(exercise.maxReps28d, 10);
  assert.equal(exercise.currentVariationId, "pronated");
  assert.equal(exercise.variationRank, 4);
  // männlich, 30 Jahre: novice 3 / intermediate 8 / advanced 13 -> 10 Wdh = intermediate
  assert.equal(exercise.level, "intermediate");
});

test("getStrengthState: maxReps28d/Level sind auf die aktuell trainierte Variante beschränkt (§31/§103, Review-Fix Runde 1)", () => {
  // Repro aus dem Review: 15 Wdh in "regression" (rank 1), 10 Wdh in "pronated" (rank 4, aktuell) -
  // vor dem Fix ergab das fälschlich maxReps28d: 15 mit variationRank: 4 -> "advanced" (statt
  // "intermediate" für die tatsächlich trainierte Variante).
  const setLogs = [
    setLog({ exerciseId: "pull_up", variationId: "regression", reps: 15, daysAgo: 5 }),
    setLog({ exerciseId: "pull_up", variationId: "pronated", reps: 10, daysAgo: 1 }),
  ];
  const state = getStrengthState({
    setLogs,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: body80,
    static: staticInfo,
    now,
  });
  const exercise = state.byExercise.pull_up;
  assert.equal(exercise.maxReps28d, 10);
  assert.equal(exercise.currentVariationId, "pronated");
  assert.equal(exercise.variationRank, 4);
  assert.equal(exercise.level, "intermediate");
});

test("getStrengthState: Sätze außerhalb des 28-Tage-Fensters zählen nicht für maxReps28d/e1RM (Fenster-Regel)", () => {
  const setLogs = [
    setLog({ exerciseId: "push_up", variationId: "standard", reps: 40, daysAgo: 40 }),
    setLog({ exerciseId: "push_up", variationId: "standard", reps: 12, daysAgo: 2 }),
  ];
  const state = getStrengthState({
    setLogs,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: body80,
    static: staticInfo,
    now,
  });
  assert.equal(state.byExercise.push_up.maxReps28d, 12);
});

test("getStrengthState: lastTrainedAt ist fensterunabhängig - eine nur alte Übung bleibt in byExercise", () => {
  const oldTimestamp = daysAgoIso(40);
  const setLogs = [{ ...setLog({ exerciseId: "push_up", reps: 12, daysAgo: 40 }), timestamp: oldTimestamp }];
  const state = getStrengthState({
    setLogs,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: body80,
    static: staticInfo,
    now,
  });
  const exercise = state.byExercise.push_up;
  assert.equal(exercise.lastTrainedAt, oldTimestamp);
  assert.equal(exercise.maxReps28d, null);
  assert.equal(exercise.level, null);
  assert.equal(exercise.currentVariationId, "standard");
});

test("getStrengthState: byPattern wählt innerhalb eines Musters die Übung mit dem höchsten e1rmTotalKg", () => {
  const setLogs = [
    // bulgarian_split_squat (external_each_hand, knee_dominant): e1rmTotal = 2 * 22 = 44
    setLog({ exerciseId: "bulgarian_split_squat", load_each_kg: 20, reps: 3 }),
    // goblet_squat (external_total, knee_dominant): e1rmTotal = 66
    setLog({ exerciseId: "goblet_squat", load_each_kg: 60, reps: 3 }),
  ];
  const state = getStrengthState({
    setLogs,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: body80,
    static: staticInfo,
    now,
  });
  assert.equal(state.byPattern.knee_dominant.sourceExerciseId, "goblet_squat");
  assert.equal(state.byPattern.knee_dominant.e1rmTotalKg, state.byExercise.goblet_squat.e1rmTotalKg);
  // Review-Fund Task 25 (§103): byPattern trug bislang kein relativeStrength, obwohl die
  // README-§103-Tabelle (und das Fortschritt-›-Du-Screen) es als Teil des Vertrags dokumentiert -
  // hier 1:1 vom gewählten byExercise-Eintrag übernommen.
  assert.equal(state.byPattern.knee_dominant.relativeStrength, state.byExercise.goblet_squat.relativeStrength);
});

test("getStrengthState: byPattern nutzt für ein reines Bodyweight-Muster (vertical_pull via pull_up) den Bodyweight-Level, e1rmTotalKg null", () => {
  const setLogs = [setLog({ exerciseId: "pull_up", variationId: "pronated", reps: 15 })];
  const state = getStrengthState({
    setLogs,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: body80,
    static: staticInfo,
    now,
  });
  assert.deepEqual(state.byPattern.vertical_pull, {
    sourceExerciseId: "pull_up",
    e1rmTotalKg: null,
    relativeStrength: null,
    level: "advanced",
  });
});

test("getStrengthState: overallLevel ist der Median der Pattern-Level, gerade Anzahl -> das niedrigere der beiden mittleren Level", () => {
  const setLogs = [
    // horizontal_push: e1rmTotal = 2 * 15 = 30 -> rel 0.30/100 = untrained (Schwelle novice 0.45)
    setLog({ exerciseId: "dumbbell_bench_press", load_each_kg: 12.5, reps: 6 }),
    // horizontal_pull: e1rmTotal = 2 * 25 = 50 -> rel 0.50 -> novice (>=0.45 <0.8)
    setLog({ exerciseId: "dumbbell_row", load_each_kg: 20.833333333333332, reps: 6 }),
    // knee_dominant: e1rmTotal = 70 (external_total, x1) -> rel 0.70 -> intermediate (>=0.6 <0.85)
    setLog({ exerciseId: "goblet_squat", load_each_kg: 58.333333333333336, reps: 6 }),
    // hip_hinge: e1rmTotal = 2 * 70 = 140 -> rel 1.40 -> advanced (>=1.35)
    setLog({ exerciseId: "dumbbell_romanian_deadlift", load_each_kg: 58.333333333333336, reps: 6 }),
  ];
  const state = getStrengthState({
    setLogs,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: { massKg: 100 },
    static: staticInfo,
    now,
  });
  assert.equal(state.byPattern.horizontal_push.level, "untrained");
  assert.equal(state.byPattern.horizontal_pull.level, "novice");
  assert.equal(state.byPattern.knee_dominant.level, "intermediate");
  assert.equal(state.byPattern.hip_hinge.level, "advanced");
  // sortiert: untrained, novice, intermediate, advanced -> mittlere zwei: novice/intermediate -> niedrigeres: novice
  assert.equal(state.overallLevel, "novice");
});

test("getStrengthState: overallLevel ist der Median der Pattern-Level, ungerade Anzahl -> die mittlere", () => {
  const setLogs = [
    setLog({ exerciseId: "dumbbell_bench_press", load_each_kg: 12.5, reps: 6 }), // horizontal_push: untrained
    setLog({ exerciseId: "dumbbell_row", load_each_kg: 20.833333333333332, reps: 6 }), // horizontal_pull: novice
    setLog({ exerciseId: "goblet_squat", load_each_kg: 58.333333333333336, reps: 6 }), // knee_dominant: intermediate
    setLog({ exerciseId: "dumbbell_romanian_deadlift", load_each_kg: 58.333333333333336, reps: 6 }), // hip_hinge: advanced
    // vertical_push: e1rmTotal = 2 * 35 = 70 -> rel 0.70 -> intermediate (>=0.63 <0.85)
    setLog({ exerciseId: "dumbbell_shoulder_press", load_each_kg: 29.166666666666668, reps: 6 }),
  ];
  const state = getStrengthState({
    setLogs,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: { massKg: 100 },
    static: staticInfo,
    now,
  });
  assert.equal(state.byPattern.vertical_push.level, "intermediate");
  // sortiert: untrained, novice, intermediate, intermediate, advanced -> Mitte (Index 2): intermediate
  assert.equal(state.overallLevel, "intermediate");
});

test("getStrengthState: overallLevel ist null bei weniger als 2 Mustern mit Level", () => {
  const setLogs = [setLog({ exerciseId: "dumbbell_bench_press", load_each_kg: 20, reps: 8 })];
  const state = getStrengthState({
    setLogs,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: body80,
    static: staticInfo,
    now,
  });
  assert.equal(Object.keys(state.byPattern).length, 1);
  assert.equal(state.overallLevel, null);
});

test("getStrengthState: trendSlopePerWeek funktioniert auch für external_total, seit load_each_kg gelesen wird (§37)", () => {
  const setLogs = [
    setLog({ exerciseId: "goblet_squat", load_each_kg: 20, reps: 8, daysAgo: 21 }),
    setLog({ exerciseId: "goblet_squat", load_each_kg: 20.5, reps: 8, daysAgo: 14 }),
    setLog({ exerciseId: "goblet_squat", load_each_kg: 21, reps: 8, daysAgo: 7 }),
    setLog({ exerciseId: "goblet_squat", load_each_kg: 21.5, reps: 8, daysAgo: 0 }),
  ];
  const state = getStrengthState({
    setLogs,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: body80,
    static: staticInfo,
    now,
  });
  const trendSlopePerWeek = state.byExercise.goblet_squat.trendSlopePerWeek;
  assert.notEqual(trendSlopePerWeek, null);
  assert.ok(trendSlopePerWeek > 0, `got ${trendSlopePerWeek}`);
});

test("getStrengthState: trendSlopePerWeek bleibt für bodyweight-Übungen null, selbst mit genug Datenpunkten", () => {
  const setLogs = [
    setLog({ exerciseId: "push_up", variationId: "standard", reps: 10, daysAgo: 21 }),
    setLog({ exerciseId: "push_up", variationId: "standard", reps: 11, daysAgo: 14 }),
    setLog({ exerciseId: "push_up", variationId: "standard", reps: 12, daysAgo: 7 }),
    setLog({ exerciseId: "push_up", variationId: "standard", reps: 13, daysAgo: 0 }),
  ];
  const state = getStrengthState({
    setLogs,
    sessions: [normalSession],
    benchmarks: [],
    exercises: EXERCISES,
    body: body80,
    static: staticInfo,
    now,
  });
  assert.equal(state.byExercise.push_up.trendSlopePerWeek, null);
});
