import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { setActivePinia, createPinia } from "pinia";
import { useTrainingLogStore } from "./trainingLog.js";
import { getAll } from "../db/index.js";

function set(overrides = {}) {
  return {
    exercise_id: "dumbbell_bench_press",
    variation_id: "flat_bench",
    load_each_kg: 20,
    total_external_load_kg: 40,
    reps: 8,
    rir: 2,
    technique_score: "good",
    pain_score: "none",
    ...overrides,
  };
}

test("TrainingLog-Store: logSet vergibt fortlaufende set_index und eigene Timestamps; eine unvollständige Session zählt nicht als abgeschlossen (§33)", async () => {
  setActivePinia(createPinia());
  const trainingLog = useTrainingLogStore();

  const sessionId = await trainingLog.startSession({
    exercise_id: "dumbbell_bench_press",
    day_type: "A",
    now: new Date("2026-01-01T10:00:00.000Z"),
  });

  const log1 = await trainingLog.logSet(sessionId, set({ reps: 8 }), new Date("2026-01-01T10:01:00.000Z"));
  const log2 = await trainingLog.logSet(sessionId, set({ reps: 7 }), new Date("2026-01-01T10:03:00.000Z"));

  assert.equal(log1.set_index, 0);
  assert.equal(log2.set_index, 1);
  assert.notEqual(log1.timestamp, log2.timestamp);
  assert.equal(log1.session_id, sessionId);

  const session = trainingLog.sessions.find((s) => s.id === sessionId);
  assert.equal(session.completed, false);
  assert.equal(
    trainingLog.completedExerciseIdsFor("2026-01-01").includes("dumbbell_bench_press"),
    false,
    "eine nicht abgeschlossene Session darf die Übung nicht als erledigt markieren",
  );
});

test("TrainingLog-Store: completeSession markiert die Session als abgeschlossen und berechnet duration_seconds aus started_at (§35.3)", async () => {
  setActivePinia(createPinia());
  const trainingLog = useTrainingLogStore();

  const sessionId = await trainingLog.startSession({
    exercise_id: "pull_up",
    day_type: "B",
    now: new Date("2026-01-02T09:00:00.000Z"),
  });

  const completed = await trainingLog.completeSession(sessionId, new Date("2026-01-02T09:05:00.000Z"));

  assert.equal(completed.completed, true);
  assert.equal(completed.duration_seconds, 300);
  assert.ok(completed.duration_seconds >= 0);
  assert.equal(trainingLog.completedExerciseIdsFor("2026-01-02").includes("pull_up"), true);
});

test("TrainingLog-Store: load liefert nach einem Reload aus einer neuen Store-Instanz dieselben Records", async () => {
  setActivePinia(createPinia());
  const trainingLog = useTrainingLogStore();

  const sessionId = await trainingLog.startSession({
    exercise_id: "goblet_squat",
    day_type: "A",
    now: new Date("2026-01-03T08:00:00.000Z"),
  });
  await trainingLog.logSet(sessionId, set({ exercise_id: "goblet_squat" }), new Date("2026-01-03T08:02:00.000Z"));
  await trainingLog.completeSession(sessionId, new Date("2026-01-03T08:04:00.000Z"));

  setActivePinia(createPinia());
  const reloaded = useTrainingLogStore();
  await reloaded.load();

  assert.equal(
    reloaded.sessions.some((s) => s.id === sessionId && s.completed === true),
    true,
  );
  assert.equal(
    reloaded.setLogs.some((l) => l.session_id === sessionId),
    true,
  );
});

test("TrainingLog-Store: load() ist memoisiert - das gespeicherte Promise bleibt bei mehrfachem Aufruf dasselbe Objekt", async () => {
  setActivePinia(createPinia());
  const trainingLog = useTrainingLogStore();

  assert.equal(trainingLog.loaded, false);

  // Pinia wrapt jede Promise-zurueckgebende Action zusaetzlich in ein eigenes .then(), daher waeren
  // die *Rueckgabewerte* zweier load()-Aufrufe immer unterschiedliche Promise-Objekte, selbst bei
  // korrekter Memoisierung - ein Vergleich der Rueckgabewerte waere also kein Beweis. Der eigentliche
  // Speicher ist state.loadPromise: der muss bei zwei Aufrufen identisch bleiben, sonst wuerde ein
  // zweites Mal Promise.all(...) (und damit 5x getAll) angestossen.
  const pending = trainingLog.load();
  const promiseAfterFirstCall = trainingLog.loadPromise;

  trainingLog.load();
  const promiseAfterSecondCall = trainingLog.loadPromise;

  assert.equal(
    promiseAfterFirstCall,
    promiseAfterSecondCall,
    "zwei Aufrufe muessen dasselbe gespeicherte Promise nutzen statt ein neues Promise.all() anzustossen",
  );

  await pending;
  assert.equal(trainingLog.loaded, true);

  // Auch nach dem Aufloesen bleibt das gespeicherte Promise unveraendert - kein erneuter DB-Zugriff
  // bei einem spaeteren Aufruf.
  trainingLog.load();
  assert.equal(trainingLog.loadPromise, promiseAfterFirstCall);
});

test("TrainingLog-Store: saveBodyMeasurement überschreibt einen bestehenden Eintrag am selben Datum (keyPath date)", async () => {
  setActivePinia(createPinia());
  const trainingLog = useTrainingLogStore();

  await trainingLog.saveBodyMeasurement({ date: "2026-01-04", body_mass_kg: 80 });
  await trainingLog.saveBodyMeasurement({ date: "2026-01-04", body_mass_kg: 79.5 });

  const entries = trainingLog.bodyMeasurements.filter((b) => b.date === "2026-01-04");
  assert.equal(entries.length, 1);
  assert.equal(entries[0].body_mass_kg, 79.5);

  setActivePinia(createPinia());
  const reloaded = useTrainingLogStore();
  await reloaded.load();
  const reloadedEntries = reloaded.bodyMeasurements.filter((b) => b.date === "2026-01-04");
  assert.equal(reloadedEntries.length, 1);
  assert.equal(reloadedEntries[0].body_mass_kg, 79.5);
});

test("TrainingLog-Store: setLogsByExercise gruppiert SetLogs nach exercise_id", async () => {
  setActivePinia(createPinia());
  const trainingLog = useTrainingLogStore();

  const sessionId = await trainingLog.startSession({
    exercise_id: "dumbbell_row",
    day_type: "A",
    now: new Date("2026-01-05T08:00:00.000Z"),
  });
  await trainingLog.logSet(sessionId, set({ exercise_id: "dumbbell_row" }), new Date("2026-01-05T08:01:00.000Z"));
  await trainingLog.logSet(sessionId, set({ exercise_id: "dumbbell_row" }), new Date("2026-01-05T08:03:00.000Z"));
  await trainingLog.logSet(sessionId, set({ exercise_id: "pull_up" }), new Date("2026-01-05T08:05:00.000Z"));

  const byExercise = trainingLog.setLogsByExercise;
  assert.equal(byExercise.get("dumbbell_row").length, 2);
  assert.equal(byExercise.get("pull_up").length, 1);
});

test("TrainingLog-Store: latestBodyMeasurement liefert den Eintrag mit dem jüngsten Datum, oder null ohne Daten", async () => {
  setActivePinia(createPinia());
  const trainingLog = useTrainingLogStore();

  assert.equal(trainingLog.latestBodyMeasurement, null);

  await trainingLog.saveBodyMeasurement({ date: "2026-01-06", body_mass_kg: 81 });
  await trainingLog.saveBodyMeasurement({ date: "2026-01-08", body_mass_kg: 80.5 });
  await trainingLog.saveBodyMeasurement({ date: "2026-01-07", body_mass_kg: 80.8 });

  assert.equal(trainingLog.latestBodyMeasurement.date, "2026-01-08");
});

test("TrainingLog-Store: todayRecoveryLog(dateStr) findet den RecoveryLog eines Datums, saveRecoveryLog überschreibt (keyPath date)", async () => {
  setActivePinia(createPinia());
  const trainingLog = useTrainingLogStore();

  assert.equal(trainingLog.todayRecoveryLog("2026-01-09"), null);

  await trainingLog.saveRecoveryLog({ date: "2026-01-09", sleep_quality: "good" });
  assert.equal(trainingLog.todayRecoveryLog("2026-01-09").sleep_quality, "good");

  await trainingLog.saveRecoveryLog({ date: "2026-01-09", sleep_quality: "poor" });
  assert.equal(trainingLog.todayRecoveryLog("2026-01-09").sleep_quality, "poor");
  assert.equal(trainingLog.recoveryLogs.filter((r) => r.date === "2026-01-09").length, 1);
});

test("TrainingLog-Store: saveBenchmark schreibt und aktualisiert das In-Memory-Array (keyPath date)", async () => {
  setActivePinia(createPinia());
  const trainingLog = useTrainingLogStore();

  await trainingLog.saveBenchmark({ date: "2026-01-10", pushup_max_reps: 20 });
  assert.equal(trainingLog.benchmarks.length, 1);

  await trainingLog.saveBenchmark({ date: "2026-01-10", pushup_max_reps: 22 });
  assert.equal(trainingLog.benchmarks.length, 1);
  assert.equal(trainingLog.benchmarks[0].pushup_max_reps, 22);
});

test("TrainingLog-Store: saveCalibrationResult schreibt Session und SetLogs wie sie übergeben werden (§35.3)", async () => {
  setActivePinia(createPinia());
  const trainingLog = useTrainingLogStore();

  const sessionId = "session-calibration-1";
  const session = {
    id: sessionId,
    date: "2026-01-11",
    day_type: "calibration",
    scheduled_time: null,
    actual_time: "2026-01-11T08:00:00.000Z",
    exercise_id: "dumbbell_bench_press",
    completed: true,
  };
  const setLogs = [
    {
      id: "log-calibration-1",
      session_id: sessionId,
      exercise_id: "dumbbell_bench_press",
      variation_id: "flat_bench",
      load_each_kg: 18,
      total_external_load_kg: 36,
      reps: 10,
      rir: 2,
      technique_score: "good",
      pain_score: "none",
      timestamp: "2026-01-11T08:00:00.000Z",
    },
  ];

  await trainingLog.saveCalibrationResult({ session, setLogs });

  assert.equal(trainingLog.sessions.some((s) => s.id === sessionId), true);
  assert.equal(trainingLog.setLogs.some((l) => l.id === "log-calibration-1"), true);

  setActivePinia(createPinia());
  const reloaded = useTrainingLogStore();
  await reloaded.load();
  assert.equal(reloaded.sessions.some((s) => s.id === sessionId), true);
  assert.equal(reloaded.setLogs.some((l) => l.id === "log-calibration-1"), true);
});

test("TrainingLog-Store: saveCalibrationResult zweimal mit denselben IDs dupliziert nichts (Assessment-Retry, §19)", async () => {
  setActivePinia(createPinia());
  const trainingLog = useTrainingLogStore();
  const session = { id: "baseline-retry-session", date: "2026-09-23", day_type: "calibration", exercise_id: "dumbbell_row", completed: true };
  const setLogs = [{ id: "baseline-retry-session-set-0", session_id: session.id, exercise_id: "dumbbell_row", load_each_kg: 20, total_external_load_kg: 40, reps: 8, rir: 2 }];

  await trainingLog.saveCalibrationResult({ session, setLogs });
  await trainingLog.saveCalibrationResult({ session, setLogs });

  assert.equal(trainingLog.sessions.filter((s) => s.id === session.id).length, 1);
  assert.equal(trainingLog.setLogs.filter((l) => l.id === setLogs[0].id).length, 1);
  const stored = (await getAll("setLogs")).filter((l) => l.id === setLogs[0].id);
  assert.equal(stored.length, 1);
});
