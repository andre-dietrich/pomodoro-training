// Baseline-/Benchmark-Assessment (README §19 Initialtests, §17.1 Startgewichtssuche, §35.3/§35.4/
// §35.6 Datenmodell): reine Helfer für den Assessment-Hub (AssessmentView.vue). Die sieben Tests
// sind in beliebiger Reihenfolge und über mehrere Tage verteilt erfassbar (§19 "Nicht zwingend alle
// Tests am selben Tag") - der Zwischenstand lebt als Entwurf `{kind, startedAt, results}` im
// Store `assessmentDrafts`, diese Funktionen machen daraus die zu speichernden Datensätze.

import { toLocalDateString } from "./date.js";

// §19 Reihenfolge 2.-8. (Körpergewicht kommt aus dem Profil, Core/Waden sind optional).
export const ASSESSMENT_DUMBBELL_EXERCISE_IDS = [
  "dumbbell_bench_press",
  "dumbbell_row",
  "bulgarian_split_squat",
  "dumbbell_romanian_deadlift",
  "dumbbell_shoulder_press",
];

// Ergebnis-Schlüssel im Entwurf: `pushup`/`pullup` + je Hantelübung deren exercise_id.
export const ASSESSMENT_ITEM_KEYS = ["pushup", "pullup", ...ASSESSMENT_DUMBBELL_EXERCISE_IDS];

// §17.1: "Pause mindestens ca. 3 Minuten" zwischen zwei Kalibrierungsversuchen.
export const CALIBRATION_REST_SECONDS = 180;

const DAY_TYPE_BY_KIND = { baseline: "calibration", benchmark: "benchmark" };

export function completedItemCount(results) {
  if (!results) return 0;
  return ASSESSMENT_ITEM_KEYS.filter((key) => results[key] != null).length;
}

export function isAssessmentComplete(results) {
  return completedItemCount(results) === ASSESSMENT_ITEM_KEYS.length;
}

// Erste noch offene Kachel in §19-Reihenfolge (für "Starten"/"Fortsetzen"), null wenn alle fertig.
export function firstOpenItemKey(results) {
  return ASSESSMENT_ITEM_KEYS.find((key) => results?.[key] == null) ?? null;
}

function topSet(result) {
  return result ? { load_each_kg: result.load_each_kg, reps: result.reps, rir: result.rir } : null;
}

// §35.6 Benchmark-Datensatz aus einem vollständigen Entwurf.
export function buildBenchmarkRecord(results, { date, bodyMassKg = null }) {
  return {
    date,
    body_mass_kg: bodyMassKg,
    pushup_variant: results.pushup.variant,
    pushup_max_reps: results.pushup.repetitions,
    pullup_variant: results.pullup.grip,
    pullup_added_load_kg: results.pullup.additional_load_kg,
    pullup_max_reps: results.pullup.repetitions,
    dumbbell_bench_top_set: topSet(results.dumbbell_bench_press),
    dumbbell_row_top_set: topSet(results.dumbbell_row),
    split_squat_top_set: topSet(results.bulgarian_split_squat),
    romanian_deadlift_top_set: topSet(results.dumbbell_romanian_deadlift),
    shoulder_press_top_set: topSet(results.dumbbell_shoulder_press),
  };
}

// §35.3/§35.4: je Hantelübung eine abgeschlossene Session (day_type calibration|benchmark) mit
// genau einem SetLog. total_external_load_kg folgt derselben Regel wie TrainingView (nur
// external_each_hand verdoppelt die Last je Hand, Task-8-Ruling). `exercises` = EXERCISES-Liste.
// Die IDs sind deterministisch aus dem Entwurf abgeleitet (`${kind}-${startedAt}-${exercise_id}`),
// damit ein erneuter finish()-Versuch nach einem Fehler mitten in der Schleife dieselben Schlüssel
// per put() überschreibt statt Sessions/SetLogs zu verdoppeln. Der Benchmark selbst hat keyPath
// `date` und ist damit am selben Tag ebenfalls idempotent; ein Retry erst an einem Folgetag würde
// einen zweiten Benchmark-Datensatz anlegen - bewusst außerhalb des Scopes.
// §19 (mehrtägig): Zeitstempel/Datum je Datensatz kommen aus `result.completedAt` (gesetzt, sobald
// die Kachel abgeschlossen wurde); nur Altentwürfe ohne `completedAt` fallen auf `now`/`date` zurück.
export function buildCalibrationRecords(results, { kind, startedAt, now, date, exercises }) {
  const dayType = DAY_TYPE_BY_KIND[kind];
  if (!dayType) throw new Error(`unknown assessment kind: ${kind}`);

  return ASSESSMENT_DUMBBELL_EXERCISE_IDS.filter((id) => results[id] != null).map((exerciseId) => {
    const result = results[exerciseId];
    const exercise = exercises.find((e) => e.id === exerciseId);
    const sessionId = `${kind}-${startedAt}-${exerciseId}`;
    const completedAt = result.completedAt ? new Date(result.completedAt) : null;
    const at = completedAt ?? now;
    const session = {
      id: sessionId,
      date: completedAt ? toLocalDateString(completedAt) : date,
      day_type: dayType,
      scheduled_time: null,
      actual_time: at.toISOString(),
      exercise_id: exerciseId,
      completed: true,
      duration_seconds: null,
    };
    const setLog = {
      id: `${sessionId}-set-0`,
      session_id: sessionId,
      set_index: 0,
      exercise_id: exerciseId,
      variation_id: result.variation_id,
      load_each_kg: result.load_each_kg,
      total_external_load_kg: result.load_each_kg * (exercise?.load_mode === "external_each_hand" ? 2 : 1),
      reps: result.reps,
      rir: result.rir,
      technique_score: "good",
      pain_score: "none",
      timestamp: at.toISOString(),
    };
    return { session, setLogs: [setLog] };
  });
}
