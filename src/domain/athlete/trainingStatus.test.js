import { test } from "node:test";
import assert from "node:assert/strict";
import { getTrainingStatus } from "./trainingStatus.js";
import { calculateAdherence } from "../progress.js";
import { toLocalDateString } from "../date.js";

const now = new Date("2026-09-23T08:00:00"); // Mittwoch

const equipment = { dumbbells: { available: true }, bench: { available: true }, pullup_bar: { available: true } };

const exercises = [
  { id: "dumbbell_bench_press", movement_pattern: "horizontal_push" },
  { id: "dumbbell_row", movement_pattern: "horizontal_pull" },
];

function session({ date, day_type, completed = true, actual_time }) {
  return { id: `${date}-${day_type}`, date, day_type, completed, exercise_id: "dumbbell_bench_press", actual_time };
}

test("getTrainingStatus: firstTrainingDate ignoriert calibration/benchmark", () => {
  const sessions = [
    session({ date: "2026-08-01", day_type: "calibration" }),
    session({ date: "2026-08-03", day_type: "benchmark" }),
    session({ date: "2026-08-10", day_type: "A" }),
    session({ date: "2026-08-17", day_type: "B" }),
  ];
  const status = getTrainingStatus({
    profile: { training_experience: "intermediate" },
    sessions,
    setLogs: [],
    exercises,
    equipment,
    now,
  });
  assert.equal(status.firstTrainingDate, "2026-08-10");
});

test("getTrainingStatus: ohne Trainingssessions -> firstTrainingDate null, trainingAgeWeeks 0", () => {
  const status = getTrainingStatus({
    profile: { training_experience: "none" },
    sessions: [session({ date: "2026-09-20", day_type: "calibration" })],
    setLogs: [],
    exercises,
    equipment,
    now,
  });
  assert.equal(status.firstTrainingDate, null);
  assert.equal(status.trainingAgeWeeks, 0);
});

test("getTrainingStatus: Wochengrenze Tag 0 -> trainingAgeWeeks 1", () => {
  const sessions = [session({ date: "2026-09-23", day_type: "A" })]; // heute = erste Session
  const status = getTrainingStatus({
    profile: { training_experience: "none" },
    sessions,
    setLogs: [],
    exercises,
    equipment,
    now,
  });
  assert.equal(status.trainingAgeWeeks, 1);
});

test("getTrainingStatus: Wochengrenze Tag 7 -> trainingAgeWeeks 2", () => {
  const sessions = [session({ date: "2026-09-16", day_type: "A" })]; // 7 Tage vor now
  const status = getTrainingStatus({
    profile: { training_experience: "none" },
    sessions,
    setLogs: [],
    exercises,
    equipment,
    now,
  });
  assert.equal(status.trainingAgeWeeks, 2);
});

test("getTrainingStatus: rampIn ergibt sich aus trainingExperience + trainingAgeWeeks (§23)", () => {
  const sessions = [session({ date: "2026-09-23", day_type: "A" })];
  const status = getTrainingStatus({
    profile: { training_experience: "none" },
    sessions,
    setLogs: [],
    exercises,
    equipment,
    now,
  });
  assert.deepEqual(status.rampIn, { active: true, week: 1, sets: 1, rirRange: [3, 4] });
});

test("getTrainingStatus: weeklySets führt alle Muster mit Zielwert aus WEEKLY_SET_TARGETS (§60)", () => {
  const status = getTrainingStatus({
    profile: { training_experience: "intermediate" },
    sessions: [],
    setLogs: [],
    exercises,
    equipment,
    now,
  });
  const horizontalPush = status.weeklySets.find((w) => w.pattern === "horizontal_push");
  const calf = status.weeklySets.find((w) => w.pattern === "calf");
  assert.equal(horizontalPush.target, 10);
  assert.equal(horizontalPush.sets, 0);
  assert.equal(calf.target, null); // kein README-Zielwert für "calf" (§60)
});

test("getTrainingStatus: sessionsLast7d zählt abgeschlossene A/B/deload-Sessions der letzten 7 Tage inkl. heute", () => {
  const sessions = [
    session({ date: "2026-09-23", day_type: "A" }), // heute
    session({ date: "2026-09-17", day_type: "B" }), // vor 6 Tagen -> zählt
    session({ date: "2026-09-16", day_type: "deload" }), // vor 7 Tagen -> zählt nicht mehr
    session({ date: "2026-09-22", day_type: "A", completed: false }), // nicht abgeschlossen
    session({ date: "2026-09-22", day_type: "benchmark" }), // ausgeschlossen
  ];
  const status = getTrainingStatus({
    profile: { training_experience: "intermediate" },
    sessions,
    setLogs: [],
    exercises,
    equipment,
    now,
  });
  assert.equal(status.sessionsLast7d, 2);
});

test("getTrainingStatus: lastSessionAt ist der jüngste actual_time einer abgeschlossenen A/B/deload-Session", () => {
  const sessions = [
    session({ date: "2026-09-20", day_type: "A", actual_time: "2026-09-20T09:00:00.000Z" }),
    session({ date: "2026-09-22", day_type: "B", actual_time: "2026-09-22T18:30:00.000Z" }),
    session({ date: "2026-09-23", day_type: "benchmark", actual_time: "2026-09-23T07:00:00.000Z" }),
    session({ date: "2026-09-22", day_type: "A", completed: false, actual_time: "2026-09-22T19:00:00.000Z" }),
  ];
  const status = getTrainingStatus({
    profile: { training_experience: "intermediate" },
    sessions,
    setLogs: [],
    exercises,
    equipment,
    now,
  });
  assert.equal(status.lastSessionAt, "2026-09-22T18:30:00.000Z");
});

test("getTrainingStatus: ohne Sessions ist lastSessionAt null", () => {
  const status = getTrainingStatus({
    profile: null,
    sessions: [],
    setLogs: [],
    exercises,
    equipment,
    now,
  });
  assert.equal(status.lastSessionAt, null);
});

test("getTrainingStatus: adherence28d entspricht calculateAdherence über das 28-Tage-Fenster (§58)", () => {
  const sessions = [session({ date: "2026-09-20", day_type: "A" })];
  const status = getTrainingStatus({
    profile: { training_experience: "intermediate" },
    sessions,
    setLogs: [],
    exercises,
    equipment,
    now,
  });
  const DAY_MS = 24 * 60 * 60 * 1000;
  const expected = calculateAdherence(sessions, equipment, {
    fromDate: new Date(now.getTime() - 28 * DAY_MS),
    toDate: now,
  });
  assert.equal(status.adherence28d, expected);
});

test("getTrainingStatus: adherence28d bleibt im 28-Tage-Fenster, auch bei langer Trainingshistorie (Regression: unbounded completed-Zähler)", () => {
  const DAY_MS = 24 * 60 * 60 * 1000;
  const sessions = [];
  // ~90 Tage regelmäßiges A/B-Training, jeden zweiten Tag eine abgeschlossene Session -
  // deutlich mehr abgeschlossene Sessions insgesamt als im 28-Tage-Fenster geplant sind.
  for (let i = 0; i < 90; i += 2) {
    const date = new Date(now.getTime() - i * DAY_MS);
    sessions.push(session({ date: toLocalDateString(date), day_type: i % 4 === 0 ? "A" : "B" }));
  }

  const status = getTrainingStatus({
    profile: { training_experience: "intermediate" },
    sessions,
    setLogs: [],
    exercises,
    equipment,
    now,
  });

  assert.ok(status.adherence28d >= 0 && status.adherence28d <= 1, `got ${status.adherence28d}`);

  const fromDate = new Date(now.getTime() - 28 * DAY_MS);
  const fromDateStr = toLocalDateString(fromDate);
  const toDateStr = toLocalDateString(now);
  const sessionsInWindow = sessions.filter((s) => s.date >= fromDateStr && s.date <= toDateStr);
  const expected = calculateAdherence(sessionsInWindow, equipment, { fromDate, toDate: now });
  assert.equal(status.adherence28d, expected);
});

test("getTrainingStatus: null-Profil -> keine Rampe wird fälschlich aktiviert, sondern anhand fehlender Erfahrung behandelt", () => {
  const status = getTrainingStatus({
    profile: null,
    sessions: [],
    setLogs: [],
    exercises,
    equipment,
    now,
  });
  assert.equal(status.rampIn.active, false);
});
