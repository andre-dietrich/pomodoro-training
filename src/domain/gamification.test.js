import { test } from "node:test";
import assert from "node:assert/strict";
import {
  calculatePointsForSet,
  getStreakMilestone,
  calculateXpEvents,
  getLevelForXp,
  getPointsForDate,
  BASE_POINTS,
  QUALITY_BONUS,
  PROGRESSION_BONUS,
  PROGRESSION_CONFIRMED_XP,
  POSITIVE_TREND_XP,
  ADHERENCE_XP,
  BENCHMARK_COMPLETED_XP,
} from "./gamification.js";
import { getDayType } from "./planGenerator.js";

const RULES = { lowerReps: 5, upperReps: 8, targetRir: 2 };

function set({ reps = 6, rir = 1, technique = "good", pain = "none" } = {}) {
  return { reps, rir, technique, pain };
}

test("sauberer Satz ohne Progressionskriterium -> Basis + Qualitätsbonus (Trainer-Vorschlag Batch 1: Gamification-Mechanik, Abschnitt 1)", () => {
  const points = calculatePointsForSet(set({ reps: 6, rir: 1 }), RULES);
  assert.equal(points, BASE_POINTS + QUALITY_BONUS);
});

test("Satz erfüllt §28-Progressionskriterium -> zusätzlich Progressions-Bonus (Trainer-Vorschlag Batch 1: Gamification-Mechanik, Abschnitt 1)", () => {
  const points = calculatePointsForSet(set({ reps: 8, rir: 2 }), RULES);
  assert.equal(points, BASE_POINTS + QUALITY_BONUS + PROGRESSION_BONUS);
});

test("unsaubere Technik -> nur Basispunkte, kein Qualitäts-/Progressionsbonus (Trainer-Vorschlag Batch 1: Gamification-Mechanik, Abschnitt 1)", () => {
  const points = calculatePointsForSet(set({ reps: 8, rir: 2, technique: "failed" }), RULES);
  assert.equal(points, BASE_POINTS);
});

test("pain=severe -> 0 Punkte trotz sonst perfektem Satz (Trainer-Vorschlag Batch 1: Gamification-Mechanik, Abschnitt 1)", () => {
  const points = calculatePointsForSet(set({ reps: 8, rir: 2, pain: "severe" }), RULES);
  assert.equal(points, 0);
});

test("Deckelung pro Exposition: Sätze ab der geplanten Satzzahl bringen 0 Punkte (Trainer-Vorschlag Batch 1: Gamification-Mechanik, Abschnitt 1)", () => {
  const plannedSets = 2;
  const withinPlan = calculatePointsForSet(set(), RULES, { setIndex: 1, plannedSets });
  const beyondPlan = calculatePointsForSet(set(), RULES, { setIndex: 2, plannedSets });
  assert.equal(withinPlan, BASE_POINTS + QUALITY_BONUS);
  assert.equal(beyondPlan, 0);
});

test("getStreakMilestone: 7/30/100 Tage exakt -> jeweiliger Meilenstein (Mockup-Brief 2026-08-28 Batch 2 Punkt 4)", () => {
  assert.equal(getStreakMilestone(7), 7);
  assert.equal(getStreakMilestone(30), 30);
  assert.equal(getStreakMilestone(100), 100);
});

test("getStreakMilestone: alles andere (auch > eines Meilensteins) -> null, kein Dauerzustand (Mockup-Brief 2026-08-28 Batch 2 Punkt 4)", () => {
  assert.equal(getStreakMilestone(0), null);
  assert.equal(getStreakMilestone(6), null);
  assert.equal(getStreakMilestone(8), null);
  assert.equal(getStreakMilestone(29), null);
  assert.equal(getStreakMilestone(31), null);
  assert.equal(getStreakMilestone(101), null);
});

// Mockup-Brief 2026-08-28, "Batch 3: Umsetzungsplan", Punkt 1/6.
const NOW = new Date("2026-08-24T12:00:00"); // Montag -> getDayType === "A" (Kraft-Wiederholungsbereich).
const EXERCISE = {
  id: "test_exercise",
  rep_range_strength: [5, 8],
  rep_range_volume: [8, 15],
  default_rir_strength: [2, 3],
  default_rir_volume: [1, 3],
};

function exposureLogs(sessionId, timestamp, { reps = 8, rir = 2, load_each_kg = 20 } = {}) {
  return [1, 2, 3].map((i) => ({
    id: `${sessionId}_${i}`,
    session_id: sessionId,
    exercise_id: EXERCISE.id,
    timestamp,
    reps,
    rir,
    technique_score: "good",
    pain_score: "none",
    load_each_kg,
  }));
}

test("calculateXpEvents: bestätigte §28-Progression (READY_TO_PROGRESS, zwei qualifizierende Expositionen) -> PROGRESSION_CONFIRMED-Event (Batch-3-Umsetzungsplan Punkt 1)", () => {
  const setLogs = [
    ...exposureLogs("s1", "2026-08-10T10:00:00"),
    ...exposureLogs("s2", "2026-08-17T10:00:00"),
  ];
  const events = calculateXpEvents({ setLogs, exercises: [EXERCISE], benchmarks: [], now: NOW });
  assert.deepEqual(
    events.filter((e) => e.type === "PROGRESSION_CONFIRMED"),
    [{ type: "PROGRESSION_CONFIRMED", xp: PROGRESSION_CONFIRMED_XP, exercise_id: EXERCISE.id }],
  );
});

test("calculateXpEvents: Deckelung PROGRESSION_CONFIRMED auf 1x je Übung, auch bei mehreren durchgehend qualifizierenden Expositionen (Batch-3-Umsetzungsplan Punkt 1)", () => {
  const setLogs = [
    ...exposureLogs("s1", "2026-08-03T10:00:00"),
    ...exposureLogs("s2", "2026-08-10T10:00:00"),
    ...exposureLogs("s3", "2026-08-17T10:00:00"),
    ...exposureLogs("s4", "2026-08-24T10:00:00"),
  ];
  const events = calculateXpEvents({ setLogs, exercises: [EXERCISE], benchmarks: [], now: NOW });
  assert.equal(events.filter((e) => e.type === "PROGRESSION_CONFIRMED").length, 1);
});

test("calculateXpEvents: positive §50-e1RM-Steigung -> POSITIVE_TREND-Event, max. 1x je Übung (Batch-3-Umsetzungsplan Punkt 1)", () => {
  const setLogs = [
    exposureLogs("t1", "2026-07-27T10:00:00", { reps: 6, load_each_kg: 20 })[0],
    exposureLogs("t2", "2026-08-03T10:00:00", { reps: 6, load_each_kg: 21 })[0],
    exposureLogs("t3", "2026-08-10T10:00:00", { reps: 6, load_each_kg: 22 })[0],
    exposureLogs("t4", "2026-08-17T10:00:00", { reps: 6, load_each_kg: 23 })[0],
    exposureLogs("t5", "2026-08-24T10:00:00", { reps: 6, load_each_kg: 24 })[0],
  ];
  const events = calculateXpEvents({ setLogs, exercises: [EXERCISE], benchmarks: [], now: NOW });
  assert.deepEqual(
    events.filter((e) => e.type === "POSITIVE_TREND"),
    [{ type: "POSITIVE_TREND", xp: POSITIVE_TREND_XP, exercise_id: EXERCISE.id }],
  );
});

test("calculateXpEvents: Adhärenz > 80% über die letzten 7 Tage -> ein einzelnes ADHERENCE-Event, nicht eines je Tag (Batch-3-Umsetzungsplan Punkt 1)", () => {
  const setLogs = [];
  const cursor = new Date(NOW);
  for (let i = 0; i < 7; i++) {
    if (getDayType(cursor) != null) {
      setLogs.push({
        id: `log_${i}`,
        session_id: `log_${i}`,
        exercise_id: "other_exercise",
        timestamp: cursor.toISOString(),
        reps: 5,
        rir: 3,
        technique_score: "good",
        pain_score: "none",
      });
    }
    cursor.setDate(cursor.getDate() - 1);
  }

  const events = calculateXpEvents({ setLogs, exercises: [], benchmarks: [], now: NOW });
  assert.deepEqual(events, [{ type: "ADHERENCE", xp: ADHERENCE_XP }]);
});

test("calculateXpEvents: Adhärenz <= 80% über die letzten 7 Tage -> kein ADHERENCE-Event (Batch-3-Umsetzungsplan Punkt 1)", () => {
  const events = calculateXpEvents({ setLogs: [], exercises: [], benchmarks: [], now: NOW });
  assert.equal(events.some((e) => e.type === "ADHERENCE"), false);
});

test("calculateXpEvents: abgeschlossener §44-Benchmark -> BENCHMARK_COMPLETED-Event je Benchmark-Datensatz (Batch-3-Umsetzungsplan Punkt 1)", () => {
  const events = calculateXpEvents({
    setLogs: [],
    exercises: [],
    benchmarks: [{ date: "2026-07-01" }, { date: "2026-08-01" }],
    now: NOW,
  });
  assert.deepEqual(
    events.filter((e) => e.type === "BENCHMARK_COMPLETED"),
    [
      { type: "BENCHMARK_COMPLETED", xp: BENCHMARK_COMPLETED_XP },
      { type: "BENCHMARK_COMPLETED", xp: BENCHMARK_COMPLETED_XP },
    ],
  );
});

test("getLevelForXp: 0 XP -> Level 1, 100 XP für den nächsten Levelaufstieg (Batch-3-Umsetzungsplan Punkt 2)", () => {
  assert.deepEqual(getLevelForXp(0), { level: 1, xpIntoLevel: 0, xpForNextLevel: 100 });
});

test("getLevelForXp: knapp unter der Levelgrenze bleibt im aktuellen Level (Batch-3-Umsetzungsplan Punkt 2)", () => {
  assert.deepEqual(getLevelForXp(99), { level: 1, xpIntoLevel: 99, xpForNextLevel: 100 });
});

test("getLevelForXp: exakt 100 XP -> Level 2, weitere 200 XP bis Level 3 (Batch-3-Umsetzungsplan Punkt 2)", () => {
  assert.deepEqual(getLevelForXp(100), { level: 2, xpIntoLevel: 0, xpForNextLevel: 200 });
});

test("getLevelForXp: 150 XP -> Level 2, 50 XP hinein, 200 XP bis zum nächsten Level (Batch-3-Umsetzungsplan Punkt 2)", () => {
  assert.deepEqual(getLevelForXp(150), { level: 2, xpIntoLevel: 50, xpForNextLevel: 200 });
});

test("getLevelForXp: exakt 300 XP (100 + 200) -> Level 3 (Batch-3-Umsetzungsplan Punkt 2)", () => {
  assert.deepEqual(getLevelForXp(300), { level: 3, xpIntoLevel: 0, xpForNextLevel: 300 });
});

test("getPointsForDate: summiert calculatePointsForSet über alle Sätze eines Kalendertags, andere Tage werden ignoriert (Batch-4-Umsetzungsplan Punkt 2)", () => {
  const setLogs = [
    ...exposureLogs("s1", "2026-08-24T10:00:00"), // Montag, gehört zum Tag
    ...exposureLogs("s2", "2026-08-25T10:00:00"), // Dienstag, muss ignoriert werden
  ];
  const points = getPointsForDate({ setLogs, sessions: [], exercises: [EXERCISE], date: NOW });
  const expectedPerSet = calculatePointsForSet(
    { reps: 8, rir: 2, technique: "good", pain: "none" },
    { lowerReps: 5, upperReps: 8, targetRir: 2 },
  );
  assert.equal(points, expectedPerSet * 3);
});

test("getPointsForDate: kein Trainingstag (Sonntag/Samstag) -> 0, unabhängig von vorhandenen Logs (Batch-4-Umsetzungsplan Punkt 2)", () => {
  const sunday = new Date("2026-08-23T12:00:00");
  const setLogs = exposureLogs("s1", "2026-08-23T10:00:00");
  const points = getPointsForDate({ setLogs, sessions: [], exercises: [EXERCISE], date: sunday });
  assert.equal(points, 0);
});
