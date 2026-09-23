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
  getCurrentStreakDays,
  isStreakPaused,
  getTrainedDaysInWeek,
  getBestRepsInRange,
  getWeeklySetCountsByPattern,
  WEEKLY_SET_TARGETS,
} from "./progress.js";
import { toLocalDateString } from "./date.js";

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

test("getPersonalRecords: unsaubere Technik oder Schmerz lösen keinen Rekord aus (§65/§66)", () => {
  const logs = [
    log({ exercise_id: "dumbbell_bench_press", load_each_kg: 18, reps: 8, timestamp: "2026-08-01T10:00:00Z" }),
    log({
      exercise_id: "dumbbell_bench_press",
      load_each_kg: 30,
      reps: 8,
      timestamp: "2026-08-05T10:00:00Z",
      technique_score: "failed",
    }),
    log({
      exercise_id: "dumbbell_bench_press",
      load_each_kg: 28,
      reps: 8,
      timestamp: "2026-08-08T10:00:00Z",
      pain_score: "moderate",
    }),
  ];
  const records = getPersonalRecords(logs);
  // die 30kg/28kg-Sätze wären rechnerisch bessere Rekorde, zählen aber wegen Technik/Schmerz nicht.
  assert.equal(records["dumbbell_bench_press"].maxLoadKg, 18);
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

// Task 24 (Fortschritt › Übersicht, §66): die "Bestleistungen"-Liste sortiert nach dem Datum des
// jeweils letzten Rekords - jedes der drei PR-Felder muss deshalb sein eigenes Datum tragen, auch
// wenn Höchstgewicht/e1RM und meiste Wiederholungen an unterschiedlichen Tagen aufgestellt wurden.
test("getPersonalRecords: trägt zu jedem Rekord das Datum, an dem er aufgestellt wurde (§66)", () => {
  const logs = [
    log({ exercise_id: "dumbbell_bench_press", load_each_kg: 18, reps: 8, timestamp: "2026-08-01T10:00:00Z" }),
    log({ exercise_id: "dumbbell_bench_press", load_each_kg: 20, reps: 6, timestamp: "2026-08-10T10:00:00Z" }),
    log({ exercise_id: "dumbbell_bench_press", load_each_kg: 15, reps: 12, timestamp: "2026-08-15T10:00:00Z" }),
  ];
  const bench = getPersonalRecords(logs)["dumbbell_bench_press"];
  assert.equal(bench.maxLoadKg, 20);
  assert.equal(bench.maxLoadDate, "2026-08-10");
  assert.equal(bench.maxReps, 12);
  assert.equal(bench.maxRepsDate, "2026-08-15");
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

test("getCurrentStreakDays: zählt aufeinanderfolgende Tage inkl. heute", () => {
  const now = new Date("2026-08-26T18:00:00Z");
  const setLogs = [
    log({ exercise_id: "a", load_each_kg: 10, reps: 8, timestamp: "2026-08-24T10:00:00Z" }),
    log({ exercise_id: "a", load_each_kg: 10, reps: 8, timestamp: "2026-08-25T10:00:00Z" }),
    log({ exercise_id: "a", load_each_kg: 10, reps: 8, timestamp: "2026-08-26T10:00:00Z" }),
  ];
  assert.equal(getCurrentStreakDays(setLogs, now), 3);
});

test("getCurrentStreakDays: heute noch nicht geloggt bricht die laufende Serie noch nicht", () => {
  const now = new Date("2026-08-26T08:00:00Z");
  const setLogs = [
    log({ exercise_id: "a", load_each_kg: 10, reps: 8, timestamp: "2026-08-24T10:00:00Z" }),
    log({ exercise_id: "a", load_each_kg: 10, reps: 8, timestamp: "2026-08-25T10:00:00Z" }),
  ];
  assert.equal(getCurrentStreakDays(setLogs, now), 2);
});

test("getCurrentStreakDays: eine ausgelassene Tag bricht die Serie", () => {
  const now = new Date("2026-08-26T18:00:00Z");
  const setLogs = [
    log({ exercise_id: "a", load_each_kg: 10, reps: 8, timestamp: "2026-08-20T10:00:00Z" }),
    log({ exercise_id: "a", load_each_kg: 10, reps: 8, timestamp: "2026-08-26T10:00:00Z" }),
  ];
  assert.equal(getCurrentStreakDays(setLogs, now), 1);
});

test("getCurrentStreakDays: keine Logs -> 0", () => {
  assert.equal(getCurrentStreakDays([], new Date("2026-08-26T18:00:00Z")), 0);
});

test("getCurrentStreakDays: ein geschützter Pausentag (recoveryLogs mit paused_reason) unterbricht die Serie nicht, zählt aber nicht als +1 (Mockup-Brief 2026-08-28 Batch 2 Punkt 2)", () => {
  const now = new Date("2026-08-26T18:00:00Z");
  const setLogs = [
    log({ exercise_id: "a", load_each_kg: 10, reps: 8, timestamp: "2026-08-24T10:00:00Z" }),
    // 2026-08-25 komplett ausgelassen, aber als Pausentag markiert (Schmerz)
    log({ exercise_id: "a", load_each_kg: 10, reps: 8, timestamp: "2026-08-26T10:00:00Z" }),
  ];
  const recoveryLogs = [{ date: "2026-08-25", paused_reason: "pain" }];
  // ohne recoveryLogs bricht der ausgelassene 25. die Serie weiterhin (Rückwärtskompatibilität)
  assert.equal(getCurrentStreakDays(setLogs, now), 1);
  // mit recoveryLogs wird der geschützte Tag übersprungen, die beiden echten Log-Tage zählen weiter
  assert.equal(getCurrentStreakDays(setLogs, now, recoveryLogs), 2);
});

test("getCurrentStreakDays: ein ausgelassener Tag OHNE paused_reason (oder ohne recoveryLogs-Eintrag) unterbricht die Serie weiterhin (Mockup-Brief 2026-08-28 Batch 2 Punkt 2)", () => {
  const now = new Date("2026-08-26T18:00:00Z");
  const setLogs = [
    log({ exercise_id: "a", load_each_kg: 10, reps: 8, timestamp: "2026-08-24T10:00:00Z" }),
    log({ exercise_id: "a", load_each_kg: 10, reps: 8, timestamp: "2026-08-26T10:00:00Z" }),
  ];
  // recoveryLogs-Eintrag existiert, aber ohne paused_reason (nur Wellness-Werte) -> schützt nicht
  const recoveryLogs = [{ date: "2026-08-25", paused_reason: null, sleep_quality_1_to_5: 3 }];
  assert.equal(getCurrentStreakDays(setLogs, now, recoveryLogs), 1);
});

test("isStreakPaused: 14 durchgehend geschützte Tage ohne jedes Training -> pausiert (Mockup-Brief 2026-08-28 Batch 2 Punkt 3)", () => {
  const now = new Date("2026-08-28T10:00:00Z");
  const recoveryLogs = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    recoveryLogs.push({ date: toLocalDateString(d), paused_reason: "illness" });
  }
  assert.equal(isStreakPaused(recoveryLogs, now), true);
});

test("isStreakPaused: eine Lücke innerhalb der letzten 14 Tage -> nicht pausiert (Mockup-Brief 2026-08-28 Batch 2 Punkt 3)", () => {
  const now = new Date("2026-08-28T10:00:00Z");
  const recoveryLogs = [];
  for (let i = 0; i < 14; i++) {
    if (i === 5) continue; // eine Lücke
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    recoveryLogs.push({ date: toLocalDateString(d), paused_reason: "travel" });
  }
  assert.equal(isStreakPaused(recoveryLogs, now), false);
});

test("isStreakPaused: keine recoveryLogs -> nicht pausiert", () => {
  assert.equal(isStreakPaused([], new Date("2026-08-28T10:00:00Z")), false);
});

test("getTrainedDaysInWeek: zählt nur Kalendertage mit mindestens einem gültigen Satz-Log, Mehrfach-Logs am selben Tag zählen nur einmal (Batch-4-Umsetzungsplan Punkt 2)", () => {
  const weekStart = new Date("2026-08-24T00:00:00"); // Montag
  const setLogs = [
    log({ exercise_id: "a", load_each_kg: 10, reps: 8, timestamp: "2026-08-24T10:00:00" }), // Mo
    log({ exercise_id: "a", load_each_kg: 10, reps: 6, timestamp: "2026-08-24T11:00:00" }), // Mo, zweiter Satz
    log({ exercise_id: "b", load_each_kg: 10, reps: 8, timestamp: "2026-08-26T10:00:00" }), // Mi
  ];
  assert.equal(getTrainedDaysInWeek(setLogs, weekStart), 2);
});

test("getTrainedDaysInWeek: unsaubere Technik/Schmerz zählt nicht als Trainingstag (§65/§66-Filter, Batch-4-Umsetzungsplan Punkt 2)", () => {
  const weekStart = new Date("2026-08-24T00:00:00"); // Montag
  const setLogs = [
    log({
      exercise_id: "a",
      load_each_kg: 10,
      reps: 8,
      timestamp: "2026-08-24T10:00:00",
      technique_score: "failed",
    }),
  ];
  assert.equal(getTrainedDaysInWeek(setLogs, weekStart), 0);
});

test("getTrainedDaysInWeek: Logs außerhalb der 7-Tage-Woche werden ignoriert (Batch-4-Umsetzungsplan Punkt 2)", () => {
  const weekStart = new Date("2026-08-24T00:00:00"); // Montag
  const setLogs = [log({ exercise_id: "a", load_each_kg: 10, reps: 8, timestamp: "2026-08-31T10:00:00" })]; // nächste Woche
  assert.equal(getTrainedDaysInWeek(setLogs, weekStart), 0);
});

test("getBestRepsInRange: höchste Wiederholungszahl einer Übung im Zeitraum, andere Übungen ignoriert (Batch-4-Umsetzungsplan Punkt 3)", () => {
  const setLogs = [
    log({ exercise_id: "push_up", load_each_kg: null, reps: 12, timestamp: "2026-08-24T10:00:00" }),
    log({ exercise_id: "push_up", load_each_kg: null, reps: 18, timestamp: "2026-08-26T10:00:00" }),
    log({ exercise_id: "pull_up", load_each_kg: null, reps: 30, timestamp: "2026-08-26T10:00:00" }),
  ];
  const from = new Date("2026-08-24T00:00:00");
  const to = new Date("2026-08-31T00:00:00");
  assert.equal(getBestRepsInRange(setLogs, "push_up", from, to), 18);
});

test("getBestRepsInRange: kein passender Log im Zeitraum -> null (Batch-4-Umsetzungsplan Punkt 3)", () => {
  const setLogs = [log({ exercise_id: "push_up", load_each_kg: null, reps: 12, timestamp: "2026-08-10T10:00:00" })];
  const from = new Date("2026-08-24T00:00:00");
  const to = new Date("2026-08-31T00:00:00");
  assert.equal(getBestRepsInRange(setLogs, "push_up", from, to), null);
});

test("getBestRepsInRange: unsaubere Technik/Schmerz zählt nicht (§65/§66-Filter, Batch-4-Umsetzungsplan Punkt 3)", () => {
  const setLogs = [
    log({
      exercise_id: "push_up",
      load_each_kg: null,
      reps: 25,
      timestamp: "2026-08-26T10:00:00",
      pain_score: "moderate",
    }),
  ];
  const from = new Date("2026-08-24T00:00:00");
  const to = new Date("2026-08-31T00:00:00");
  assert.equal(getBestRepsInRange(setLogs, "push_up", from, to), null);
});

test("WEEKLY_SET_TARGETS: nur die 7 Muster mit README-Deckung haben einen Zielwert, vertical_push/calf fehlen bewusst (§60, Mockup-Brief 2026-08-28 Batch 6)", () => {
  assert.deepEqual(WEEKLY_SET_TARGETS, {
    horizontal_push: 10,
    vertical_pull: 10,
    knee_dominant: 10,
    horizontal_pull: 10,
    hip_hinge: 10,
    shoulder_accessory: 8,
    core: 4,
  });
});

// Minimal-Übungsfixture, eine je der 9 echten movement_pattern-Werte aus data/exercises.js.
const PATTERN_EXERCISES = [
  { id: "ex_horizontal_push", movement_pattern: "horizontal_push" },
  { id: "ex_vertical_pull", movement_pattern: "vertical_pull" },
  { id: "ex_horizontal_pull", movement_pattern: "horizontal_pull" },
  { id: "ex_knee_dominant", movement_pattern: "knee_dominant" },
  { id: "ex_hip_hinge", movement_pattern: "hip_hinge" },
  { id: "ex_vertical_push", movement_pattern: "vertical_push" },
  { id: "ex_shoulder_accessory", movement_pattern: "shoulder_accessory" },
  { id: "ex_core", movement_pattern: "core" },
  { id: "ex_calf", movement_pattern: "calf" },
];

test("getWeeklySetCountsByPattern: zählt Sätze je Bewegungsmuster für alle 9 echten Muster, auch die zwei ohne README-Zielwert (Mockup-Brief 2026-08-28 Batch 6)", () => {
  const weekStart = new Date("2026-08-24T00:00:00"); // Montag
  const setLogs = [
    log({ exercise_id: "ex_horizontal_push", load_each_kg: 10, reps: 8, timestamp: "2026-08-24T10:00:00" }),
    log({ exercise_id: "ex_horizontal_push", load_each_kg: 10, reps: 8, timestamp: "2026-08-25T10:00:00" }),
    log({ exercise_id: "ex_vertical_push", load_each_kg: 10, reps: 8, timestamp: "2026-08-24T10:00:00" }),
    log({ exercise_id: "ex_calf", load_each_kg: 10, reps: 8, timestamp: "2026-08-24T10:00:00" }),
  ];
  const counts = getWeeklySetCountsByPattern(setLogs, PATTERN_EXERCISES, weekStart);
  assert.deepEqual(counts, [
    { pattern: "horizontal_push", sets: 2 },
    { pattern: "vertical_pull", sets: 0 },
    { pattern: "horizontal_pull", sets: 0 },
    { pattern: "knee_dominant", sets: 0 },
    { pattern: "hip_hinge", sets: 0 },
    { pattern: "vertical_push", sets: 1 }, // kein Zielwert, aber trotzdem gezählt
    { pattern: "shoulder_accessory", sets: 0 },
    { pattern: "core", sets: 0 },
    { pattern: "calf", sets: 1 }, // kein Zielwert, aber trotzdem gezählt
  ]);
});

test("getWeeklySetCountsByPattern: Logs außerhalb der 7-Tage-Kalenderwoche werden ignoriert (Mockup-Brief 2026-08-28 Batch 6)", () => {
  const weekStart = new Date("2026-08-24T00:00:00"); // Montag
  const setLogs = [
    log({ exercise_id: "ex_horizontal_push", load_each_kg: 10, reps: 8, timestamp: "2026-08-23T10:00:00" }), // Vorwoche
    log({ exercise_id: "ex_horizontal_push", load_each_kg: 10, reps: 8, timestamp: "2026-08-31T10:00:00" }), // Folgewoche
  ];
  const counts = getWeeklySetCountsByPattern(setLogs, PATTERN_EXERCISES, weekStart);
  assert.equal(counts.find((c) => c.pattern === "horizontal_push").sets, 0);
});

test("getWeeklySetCountsByPattern: unsaubere Technik/Schmerz zählt nicht (§65/§66-Filter, Mockup-Brief 2026-08-28 Batch 6)", () => {
  const weekStart = new Date("2026-08-24T00:00:00"); // Montag
  const setLogs = [
    log({
      exercise_id: "ex_core",
      load_each_kg: null,
      reps: 12,
      timestamp: "2026-08-24T10:00:00",
      technique_score: "failed",
    }),
  ];
  const counts = getWeeklySetCountsByPattern(setLogs, PATTERN_EXERCISES, weekStart);
  assert.equal(counts.find((c) => c.pattern === "core").sets, 0);
});

test("getE1RMTotalTrendPoints: Gesamtlast-Basis je load_mode, leer für bodyweight_plus_load (§37/§41)", async () => {
  const { getE1RMTotalTrendPoints } = await import("./progress.js");
  const { EXERCISES } = await import("../data/exercises.js");
  const bench = EXERCISES.find((e) => e.id === "dumbbell_bench_press");
  const goblet = EXERCISES.find((e) => e.id === "goblet_squat");
  const pullUp = EXERCISES.find((e) => e.id === "pull_up");
  const log = (exercise_id) => ({ exercise_id, load_each_kg: 15, reps: 10, timestamp: "2026-06-01T10:00:00.000Z" });

  assert.equal(getE1RMTotalTrendPoints([log("dumbbell_bench_press")], bench)[0].value, 15 * (1 + 10 / 30) * 2);
  assert.equal(getE1RMTotalTrendPoints([log("goblet_squat")], goblet)[0].value, 15 * (1 + 10 / 30));
  assert.deepEqual(getE1RMTotalTrendPoints([log("pull_up")], pullUp), []);
});
