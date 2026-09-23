import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ASSESSMENT_ITEM_KEYS,
  CALIBRATION_REST_SECONDS,
  completedItemCount,
  isAssessmentComplete,
  firstOpenItemKey,
  buildBenchmarkRecord,
  buildCalibrationRecords,
} from "./assessment.js";
import { EXERCISES } from "../data/exercises.js";

function topSet(load, reps, rir, variation_id = "standard") {
  return { variation_id, load_each_kg: load, reps, rir };
}

const FULL_RESULTS = {
  pushup: { variant: "standard", repetitions: 12, technical_failure: true },
  pullup: { grip: "pronated", assistance: null, additional_load_kg: 0, repetitions: 5 },
  dumbbell_bench_press: topSet(20, 8, 2, "flat_bench"),
  dumbbell_row: topSet(22, 9, 2),
  bulgarian_split_squat: topSet(12, 8, 3),
  dumbbell_romanian_deadlift: topSet(24, 8, 2),
  dumbbell_shoulder_press: topSet(14, 8, 2),
};

test("Assessment: sieben Tests in §19-Reihenfolge (Liegestütz, Klimmzug, 5 Hantelübungen) (§19)", () => {
  assert.deepEqual(ASSESSMENT_ITEM_KEYS, [
    "pushup",
    "pullup",
    "dumbbell_bench_press",
    "dumbbell_row",
    "bulgarian_split_squat",
    "dumbbell_romanian_deadlift",
    "dumbbell_shoulder_press",
  ]);
});

test("Assessment: Kalibrierungspause mindestens 3 Minuten (§17.1)", () => {
  assert.ok(CALIBRATION_REST_SECONDS >= 180);
});

test("Assessment: Teilergebnisse in beliebiger Reihenfolge zählen, erst 7/7 ist vollständig (§19)", () => {
  const partial = { dumbbell_row: FULL_RESULTS.dumbbell_row, pullup: FULL_RESULTS.pullup };
  assert.equal(completedItemCount(partial), 2);
  assert.equal(isAssessmentComplete(partial), false);
  assert.equal(firstOpenItemKey(partial), "pushup");
  assert.equal(completedItemCount(null), 0);
  assert.equal(completedItemCount(FULL_RESULTS), 7);
  assert.equal(isAssessmentComplete(FULL_RESULTS), true);
  assert.equal(firstOpenItemKey(FULL_RESULTS), null);
});

test("Assessment: Benchmark-Datensatz aus vollständigem Entwurf (§35.6)", () => {
  const record = buildBenchmarkRecord(FULL_RESULTS, { date: "2026-09-23", bodyMassKg: 80 });
  assert.deepEqual(record, {
    date: "2026-09-23",
    body_mass_kg: 80,
    pushup_variant: "standard",
    pushup_max_reps: 12,
    pullup_variant: "pronated",
    pullup_added_load_kg: 0,
    pullup_max_reps: 5,
    dumbbell_bench_top_set: { load_each_kg: 20, reps: 8, rir: 2 },
    dumbbell_row_top_set: { load_each_kg: 22, reps: 9, rir: 2 },
    split_squat_top_set: { load_each_kg: 12, reps: 8, rir: 3 },
    romanian_deadlift_top_set: { load_each_kg: 24, reps: 8, rir: 2 },
    shoulder_press_top_set: { load_each_kg: 14, reps: 8, rir: 2 },
  });
});

test("Assessment: je Hantelübung eine abgeschlossene Session + ein SetLog, Gesamtlast = je Hand × 2 (§35.3/§35.4)", () => {
  const now = new Date("2026-09-23T10:00:00Z");
  const records = buildCalibrationRecords(FULL_RESULTS, {
    kind: "baseline",
    startedAt: "2026-09-20T08:00:00.000Z",
    now,
    date: "2026-09-23",
    exercises: EXERCISES,
  });

  assert.equal(records.length, 5);
  for (const { session, setLogs } of records) {
    assert.equal(session.day_type, "calibration");
    assert.equal(session.completed, true);
    assert.equal(setLogs.length, 1);
    assert.equal(setLogs[0].session_id, session.id);
    assert.equal(setLogs[0].exercise_id, session.exercise_id);
    assert.equal(setLogs[0].set_index, 0);
    assert.equal(setLogs[0].total_external_load_kg, setLogs[0].load_each_kg * 2);
  }
  assert.equal(records[0].setLogs[0].variation_id, "flat_bench");
  assert.equal(records[0].setLogs[0].load_each_kg, 20);
});

test("Assessment: Benchmark-Lauf schreibt day_type benchmark, unbekannte Art wirft (§35.3)", () => {
  const records = buildCalibrationRecords(FULL_RESULTS, { kind: "benchmark", startedAt: "2026-09-20T08:00:00.000Z", now: new Date(), date: "2026-09-23", exercises: EXERCISES });
  assert.ok(records.every((r) => r.session.day_type === "benchmark"));
  assert.throws(() => buildCalibrationRecords(FULL_RESULTS, { kind: "other", now: new Date(), date: "x", exercises: EXERCISES }));
});

test("Assessment: erneuter finish()-Versuch aus demselben Entwurf erzeugt identische IDs (kein Duplikat beim Fortsetzen, §19)", () => {
  const options = { kind: "baseline", startedAt: "2026-09-20T08:00:00.000Z", date: "2026-09-23", exercises: EXERCISES };
  const first = buildCalibrationRecords(FULL_RESULTS, { ...options, now: new Date("2026-09-23T10:00:00Z") });
  const retry = buildCalibrationRecords(FULL_RESULTS, { ...options, now: new Date("2026-09-23T10:05:00Z") });

  const ids = (records) => records.flatMap(({ session, setLogs }) => [session.id, ...setLogs.map((l) => l.id)]);
  assert.deepEqual(ids(retry), ids(first));
  assert.equal(new Set(ids(first)).size, 10, "5 Sessions + 5 SetLogs mit eindeutigen IDs");
  assert.equal(first[0].session.id, "baseline-2026-09-20T08:00:00.000Z-dumbbell_bench_press");
  assert.equal(first[0].setLogs[0].id, "baseline-2026-09-20T08:00:00.000Z-dumbbell_bench_press-set-0");

  const benchmark = buildCalibrationRecords(FULL_RESULTS, { ...options, kind: "benchmark", now: new Date() });
  assert.notEqual(benchmark[0].session.id, first[0].session.id, "Baseline und Benchmark kollidieren nicht");
});

test("Assessment: mehrtägige Baseline - Session/SetLog tragen den Abschlusszeitpunkt der Kachel, nicht den des Assessments (§19)", () => {
  const monday = new Date(2026, 8, 21, 9, 30);
  const wednesday = new Date(2026, 8, 23, 18, 0);
  const results = {
    ...FULL_RESULTS,
    dumbbell_bench_press: { ...FULL_RESULTS.dumbbell_bench_press, completedAt: monday.toISOString() },
  };
  const records = buildCalibrationRecords(results, {
    kind: "baseline",
    startedAt: "2026-09-21T07:00:00.000Z",
    now: wednesday,
    date: "2026-09-23",
    exercises: EXERCISES,
  });

  const bench = records.find((r) => r.session.exercise_id === "dumbbell_bench_press");
  assert.equal(bench.session.date, "2026-09-21");
  assert.equal(bench.session.actual_time, monday.toISOString());
  assert.equal(bench.setLogs[0].timestamp, monday.toISOString());
  // IDs bleiben deterministisch (Retry-Idempotenz).
  assert.equal(bench.session.id, "baseline-2026-09-21T07:00:00.000Z-dumbbell_bench_press");

  // Altentwurf ohne completedAt: fällt auf den Abschlusszeitpunkt zurück.
  const row = records.find((r) => r.session.exercise_id === "dumbbell_row");
  assert.equal(row.session.date, "2026-09-23");
  assert.equal(row.setLogs[0].timestamp, wednesday.toISOString());
});
