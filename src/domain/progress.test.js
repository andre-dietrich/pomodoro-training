import { test } from "node:test";
import assert from "node:assert/strict";
import {
  getPersonalRecords,
  getWeeklySetCounts,
  calculateAdherence,
  getE1RMTrendPoints,
  getExerciseTrendSlopePerWeek,
  isDeloadActiveForExercise,
  getDeloadReasonForExercise,
  excludeDeloadSessions,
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

test("getExerciseTrendSlopePerWeek: unter 4 Punkten -> kein Trend (§50)", () => {
  const points = getE1RMTrendPoints(
    [
      log({ exercise_id: "a", load_each_kg: 31.58, reps: 8, timestamp: "2026-08-01T10:00:00Z" }),
      log({ exercise_id: "a", load_each_kg: 32.37, reps: 8, timestamp: "2026-08-08T10:00:00Z" }),
      log({ exercise_id: "a", load_each_kg: 33.16, reps: 8, timestamp: "2026-08-15T10:00:00Z" }),
    ],
    "a",
  );
  assert.equal(getExerciseTrendSlopePerWeek(points), null);
});

test("getExerciseTrendSlopePerWeek: 4+ Punkte über mehrere Wochen -> Steigung in kg/Woche (§50/§92)", () => {
  const points = getE1RMTrendPoints(
    [
      log({ exercise_id: "a", load_each_kg: 31.58, reps: 8, timestamp: "2026-08-01T10:00:00Z" }), // e1RM ≈ 40
      log({ exercise_id: "a", load_each_kg: 32.37, reps: 8, timestamp: "2026-08-08T10:00:00Z" }), // e1RM ≈ 41
      log({ exercise_id: "a", load_each_kg: 33.16, reps: 8, timestamp: "2026-08-15T10:00:00Z" }), // e1RM ≈ 42
      log({ exercise_id: "a", load_each_kg: 33.95, reps: 8, timestamp: "2026-08-22T10:00:00Z" }), // e1RM ≈ 43
    ],
    "a",
  );
  const slope = getExerciseTrendSlopePerWeek(points);
  assert.ok(Math.abs(slope - 1) < 0.01, `got ${slope}`);
});

test("getExerciseTrendSlopePerWeek: 4+ Punkte, aber alle innerhalb weniger Minuten -> kein Trend statt absurder Hochrechnung (§50)", () => {
  const points = getE1RMTrendPoints(
    [
      log({ exercise_id: "a", load_each_kg: 20, reps: 8, timestamp: "2026-08-01T10:00:00Z" }),
      log({ exercise_id: "a", load_each_kg: 20.5, reps: 8, timestamp: "2026-08-01T10:02:00Z" }),
      log({ exercise_id: "a", load_each_kg: 21, reps: 8, timestamp: "2026-08-01T10:04:00Z" }),
      log({ exercise_id: "a", load_each_kg: 21.5, reps: 8, timestamp: "2026-08-01T10:06:00Z" }),
    ],
    "a",
  );
  assert.equal(getExerciseTrendSlopePerWeek(points), null);
});

test("getExerciseTrendSlopePerWeek: identische Zeitstempel -> kein Trend statt NaN (§50)", () => {
  const points = getE1RMTrendPoints(
    [
      log({ exercise_id: "a", load_each_kg: 20, reps: 8, timestamp: "2026-08-01T10:00:00Z" }),
      log({ exercise_id: "a", load_each_kg: 21, reps: 8, timestamp: "2026-08-01T10:00:00Z" }),
      log({ exercise_id: "a", load_each_kg: 22, reps: 8, timestamp: "2026-08-01T10:00:00Z" }),
      log({ exercise_id: "a", load_each_kg: 23, reps: 8, timestamp: "2026-08-01T10:00:00Z" }),
    ],
    "a",
  );
  assert.equal(getExerciseTrendSlopePerWeek(points), null);
});

test("isDeloadActiveForExercise: fallendes e1RM dieser Übung + anhaltende Müdigkeit -> Deload aktiv (§55)", () => {
  const setLogs = [
    log({ exercise_id: "dumbbell_bench_press", load_each_kg: 20, reps: 8, timestamp: "2026-08-01T10:00:00Z" }),
    log({ exercise_id: "dumbbell_bench_press", load_each_kg: 19, reps: 8, timestamp: "2026-08-08T10:00:00Z" }),
    log({ exercise_id: "dumbbell_bench_press", load_each_kg: 18, reps: 8, timestamp: "2026-08-15T10:00:00Z" }),
  ];
  const recoveryLogs = [
    { date: "2026-08-13", general_fatigue_1_to_5: 4, joint_pain_0_to_10: 0 },
    { date: "2026-08-14", general_fatigue_1_to_5: 5, joint_pain_0_to_10: 0 },
    { date: "2026-08-15", general_fatigue_1_to_5: 4, joint_pain_0_to_10: 0 },
  ];
  assert.equal(
    isDeloadActiveForExercise({ setLogs, exerciseId: "dumbbell_bench_press", recoveryLogs }),
    true,
  );
});

test("isDeloadActiveForExercise: stabile Leistung -> kein Deload, auch bei Müdigkeit", () => {
  const setLogs = [
    log({ exercise_id: "dumbbell_bench_press", load_each_kg: 18, reps: 8, timestamp: "2026-08-01T10:00:00Z" }),
    log({ exercise_id: "dumbbell_bench_press", load_each_kg: 19, reps: 8, timestamp: "2026-08-08T10:00:00Z" }),
    log({ exercise_id: "dumbbell_bench_press", load_each_kg: 20, reps: 8, timestamp: "2026-08-15T10:00:00Z" }),
  ];
  const recoveryLogs = [{ date: "2026-08-15", general_fatigue_1_to_5: 5, joint_pain_0_to_10: 0 }];
  assert.equal(
    isDeloadActiveForExercise({ setLogs, exerciseId: "dumbbell_bench_press", recoveryLogs }),
    false,
  );
});

test("isDeloadActiveForExercise: bleibt aktiv innerhalb von durationWeeks ab der ersten Deload-Session, unabhängig vom rohen Trend danach (§55/§35.3)", () => {
  const sessions = [
    { id: "s1", exercise_id: "dumbbell_bench_press", day_type: "deload", date: "2026-08-10", completed: true },
  ];
  // Roher Trend würde inzwischen "kein Deload" sagen (steigendes e1RM, keine Müdigkeit) -> egal, Serie ist noch aktiv.
  const setLogs = [
    log({ exercise_id: "dumbbell_bench_press", load_each_kg: 18, reps: 8, timestamp: "2026-08-01T10:00:00Z" }),
    log({ exercise_id: "dumbbell_bench_press", load_each_kg: 19, reps: 8, timestamp: "2026-08-08T10:00:00Z" }),
    log({ exercise_id: "dumbbell_bench_press", load_each_kg: 20, reps: 8, timestamp: "2026-08-10T10:00:00Z" }),
  ];
  const now = new Date("2026-08-14T10:00:00Z"); // 4 Tage nach Serienstart, innerhalb 1 Woche
  assert.equal(
    isDeloadActiveForExercise({ setLogs, exerciseId: "dumbbell_bench_press", recoveryLogs: [], sessions, now }),
    true,
  );
});

test("isDeloadActiveForExercise: nach Ablauf der Dauer wird wieder frisch aus den Rohdaten geprüft (§55)", () => {
  const sessions = [
    { id: "s1", exercise_id: "dumbbell_bench_press", day_type: "deload", date: "2026-08-01", completed: true },
  ];
  const now = new Date("2026-08-20T10:00:00Z"); // >1 Woche nach Serienstart -> Fenster vorbei
  assert.equal(
    isDeloadActiveForExercise({ setLogs: [], exerciseId: "dumbbell_bench_press", recoveryLogs: [], sessions, now }),
    false,
  );
});

test("isDeloadActiveForExercise: das Fenster ist an die ERSTE Session der laufenden Deload-Serie verankert, nicht an jede weitere (§55)", () => {
  const sessions = [
    { id: "s1", exercise_id: "dumbbell_bench_press", day_type: "deload", date: "2026-08-01", completed: true },
    { id: "s2", exercise_id: "dumbbell_bench_press", day_type: "deload", date: "2026-08-07", completed: true },
  ];
  const now = new Date("2026-08-09T10:00:00Z"); // 8 Tage nach s1 -> Fenster vorbei, obwohl s2 näher liegt
  assert.equal(
    isDeloadActiveForExercise({ setLogs: [], exerciseId: "dumbbell_bench_press", recoveryLogs: [], sessions, now }),
    false,
  );
});

test("isDeloadActiveForExercise: eine normale Session dazwischen beendet die Serie -> eine neue Deload-Session startet eine neue Serie", () => {
  const sessions = [
    { id: "s1", exercise_id: "dumbbell_bench_press", day_type: "deload", date: "2026-08-01", completed: true },
    { id: "s2", exercise_id: "dumbbell_bench_press", day_type: "A", date: "2026-08-08", completed: true },
    { id: "s3", exercise_id: "dumbbell_bench_press", day_type: "deload", date: "2026-08-10", completed: true },
  ];
  const now = new Date("2026-08-14T10:00:00Z"); // 4 Tage nach s3, innerhalb der neuen Serie
  assert.equal(
    isDeloadActiveForExercise({ setLogs: [], exerciseId: "dumbbell_bench_press", recoveryLogs: [], sessions, now }),
    true,
  );
});

test("isDeloadActiveForExercise: eigene Deload-Sätze zählen nach Ablauf des Fensters nicht als Trend-Datenpunkt für eine erneute Live-Erkennung (§55)", () => {
  const sessions = [
    { id: "s1", exercise_id: "dumbbell_bench_press", day_type: "A", date: "2026-06-01", completed: true },
    { id: "s2", exercise_id: "dumbbell_bench_press", day_type: "deload", date: "2026-06-08", completed: true },
  ];
  const setLogs = [
    log({ exercise_id: "dumbbell_bench_press", load_each_kg: 20, reps: 8, timestamp: "2026-05-25T10:00:00Z" }),
    {
      session_id: "s1",
      exercise_id: "dumbbell_bench_press",
      load_each_kg: 19,
      reps: 8,
      timestamp: "2026-06-01T10:00:00Z",
    },
    {
      // Bewusst leichte Deload-Sätze -> künstlich niedriges e1RM, darf nicht als 3. fallendes
      // Ergebnis in die rohe Trend-Erkennung einfließen (das Fenster ist längst abgelaufen).
      session_id: "s2",
      exercise_id: "dumbbell_bench_press",
      load_each_kg: 10,
      reps: 8,
      timestamp: "2026-06-08T10:00:00Z",
    },
  ];
  const recoveryLogs = [{ date: "2026-06-08", general_fatigue_1_to_5: 5, joint_pain_0_to_10: 0 }];
  const now = new Date("2026-08-25T10:00:00Z"); // weit nach Ablauf des 1-Wochen-Fensters von s2
  assert.equal(
    isDeloadActiveForExercise({ setLogs, exerciseId: "dumbbell_bench_press", recoveryLogs, sessions, now }),
    false,
  );
});

test("getDeloadReasonForExercise: schließt Deload-Sätze ebenfalls aus dem rohen Trend aus (§55)", () => {
  const sessions = [{ id: "s2", exercise_id: "dumbbell_bench_press", day_type: "deload", date: "2026-06-08" }];
  const setLogs = [
    log({ exercise_id: "dumbbell_bench_press", load_each_kg: 20, reps: 8, timestamp: "2026-05-25T10:00:00Z" }),
    {
      session_id: "s2",
      exercise_id: "dumbbell_bench_press",
      load_each_kg: 10,
      reps: 8,
      timestamp: "2026-06-08T10:00:00Z",
    },
  ];
  const recoveryLogs = [{ date: "2026-06-08", general_fatigue_1_to_5: 5, joint_pain_0_to_10: 0 }];
  assert.equal(
    getDeloadReasonForExercise({ setLogs, exerciseId: "dumbbell_bench_press", recoveryLogs, sessions }),
    null,
  );
});

test("excludeDeloadSessions: filtert SetLogs aus Deload-Sessions heraus, lässt normale Sessions unverändert (§55)", () => {
  const sessions = [
    { id: "s1", day_type: "A" },
    { id: "s2", day_type: "deload" },
  ];
  const setLogs = [
    { session_id: "s1", reps: 8 },
    { session_id: "s2", reps: 8 },
  ];
  const result = excludeDeloadSessions(setLogs, sessions);
  assert.deepEqual(result, [{ session_id: "s1", reps: 8 }]);
});
