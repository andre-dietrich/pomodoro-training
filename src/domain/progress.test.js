import { test } from "node:test";
import assert from "node:assert/strict";
import {
  getPersonalRecords,
  getWeeklySetCounts,
  calculateAdherence,
  getE1RMTrendPoints,
} from "./progress.js";

function log({ exercise_id, load_each_kg, reps, rir = 2, timestamp, technique_score = "good", pain_score = "none" }) {
  return { exercise_id, load_each_kg, reps, rir, timestamp, technique_score, pain_score };
}

test("getPersonalRecords: höchstes Gewicht, bestes e1RM und meiste Wiederholungen je Übung (§66)", () => {
  const logs = [
    log({ exercise_id: "dumbbell_bench_press", load_each_kg: 18, reps: 8, timestamp: "2026-08-01T10:00:00Z" }),
    log({ exercise_id: "dumbbell_bench_press", load_each_kg: 20, reps: 6, timestamp: "2026-08-10T10:00:00Z" }),
    log({ exercise_id: "dumbbell_bench_press", load_each_kg: 18, reps: 10, timestamp: "2026-08-15T10:00:00Z" }),
  ];
  const records = getPersonalRecords(logs);
  const bench = records["dumbbell_bench_press"];
  assert.equal(bench.maxLoadKg, 20);
  assert.equal(bench.maxReps, 10);
  // e1RM: 20*(1+6/30)=24 vs 18*(1+8/30)=22.8 vs 18*(1+10/30)=24 -> bestes ist 24 (20kg-Satz oder 18kg/10-Satz, gleich)
  assert.ok(Math.abs(bench.maxE1RM - 24) < 0.01);
});

test("getPersonalRecords: Körpergewichtsübung ohne Zusatzlast bekommt kein sinnloses 0kg-e1RM (§40/§41)", () => {
  const logs = [
    log({ exercise_id: "pull_up", load_each_kg: 0, reps: 7, timestamp: "2026-08-01T10:00:00Z" }),
    log({ exercise_id: "pull_up", load_each_kg: 0, reps: 8, timestamp: "2026-08-02T10:00:00Z" }),
  ];
  const records = getPersonalRecords(logs);
  assert.equal(records["pull_up"].maxLoadKg, null);
  assert.equal(records["pull_up"].maxE1RM, null);
  assert.equal(records["pull_up"].maxReps, 8);
});

test("getPersonalRecords: getrennte Rekorde je Übung", () => {
  const logs = [
    log({ exercise_id: "dumbbell_bench_press", load_each_kg: 18, reps: 8, timestamp: "2026-08-01T10:00:00Z" }),
    log({ exercise_id: "dumbbell_row", load_each_kg: 16, reps: 8, timestamp: "2026-08-01T10:00:00Z" }),
  ];
  const records = getPersonalRecords(logs);
  assert.equal(records["dumbbell_bench_press"].maxLoadKg, 18);
  assert.equal(records["dumbbell_row"].maxLoadKg, 16);
});

test("getWeeklySetCounts: zählt Arbeitssätze pro Kalenderwoche", () => {
  const logs = [
    log({ exercise_id: "a", load_each_kg: 10, reps: 8, timestamp: "2026-08-03T10:00:00Z" }), // Woche 32
    log({ exercise_id: "a", load_each_kg: 10, reps: 8, timestamp: "2026-08-04T10:00:00Z" }), // Woche 32
    log({ exercise_id: "a", load_each_kg: 10, reps: 8, timestamp: "2026-08-11T10:00:00Z" }), // Woche 33
  ];
  const counts = getWeeklySetCounts(logs);
  assert.deepEqual(counts, [
    { week: "2026-W32", sets: 2 },
    { week: "2026-W33", sets: 1 },
  ]);
});

test("calculateAdherence: Verhältnis abgeschlossener zu geplanten Blöcken (§58)", () => {
  const equipment = { dumbbells: { available: true }, bench: { available: true }, pullup_bar: { available: true } };
  // Montag (A, 6 Blöcke geplant) bis Dienstag (B, 6 Blöcke geplant) = 12 geplant
  const sessions = [
    { date: "2026-08-24", completed: true, day_type: "A" }, // Montag, 1 von 6 erledigt
    { date: "2026-08-25", completed: true, day_type: "B" },
    { date: "2026-08-25", completed: true, day_type: "B" },
  ];
  const adherence = calculateAdherence(sessions, equipment, {
    fromDate: new Date("2026-08-24T00:00:00"),
    toDate: new Date("2026-08-25T00:00:00"),
  });
  assert.ok(Math.abs(adherence - 3 / 12) < 0.001);
});

test("getE1RMTrendPoints: liefert e1RM-Datenpunkte für eine Übung, sortiert nach Zeit", () => {
  const logs = [
    log({ exercise_id: "dumbbell_bench_press", load_each_kg: 20, reps: 8, timestamp: "2026-08-10T10:00:00Z" }),
    log({ exercise_id: "dumbbell_bench_press", load_each_kg: 18, reps: 8, timestamp: "2026-08-01T10:00:00Z" }),
    log({ exercise_id: "dumbbell_row", load_each_kg: 16, reps: 8, timestamp: "2026-08-05T10:00:00Z" }),
  ];
  const points = getE1RMTrendPoints(logs, "dumbbell_bench_press");
  assert.equal(points.length, 2);
  assert.ok(points[0].t < points[1].t);
  assert.ok(Math.abs(points[1].value - 25.333) < 0.01); // 20*(1+8/30)
});
