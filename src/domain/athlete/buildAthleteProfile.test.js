import { test } from "node:test";
import assert from "node:assert/strict";
import { buildAthleteProfile } from "./buildAthleteProfile.js";
import { emptyAthleteProfile } from "./athleteProfile.js";
import { EXERCISES } from "../../data/exercises.js";
import { toLocalDateString } from "../date.js";

const now = new Date("2026-09-23T08:00:00");
const DAY_MS = 24 * 60 * 60 * 1000;

function daysAgoDate(daysAgo) {
  return new Date(now.getTime() - daysAgo * DAY_MS);
}
function daysAgoIso(daysAgo) {
  return daysAgoDate(daysAgo).toISOString();
}
function daysAgoDateStr(daysAgo) {
  return toLocalDateString(daysAgoDate(daysAgo));
}

test("buildAthleteProfile: ohne Profil -> leeres, aber gültiges Modell, keine Exception (§103)", () => {
  const profile = buildAthleteProfile({
    profile: null,
    equipment: {},
    exercises: EXERCISES,
    bodyMeasurements: [],
    benchmarks: [],
    setLogs: [],
    sessions: [],
    recoveryLogs: [],
    now,
  });

  const empty = emptyAthleteProfile();
  assert.deepEqual(profile.static, empty.static);
  assert.deepEqual(profile.body, empty.body);
  assert.deepEqual(profile.strength, empty.strength);
  assert.deepEqual(profile.trainingStatus, empty.trainingStatus);
  assert.deepEqual(profile.readiness, empty.readiness);
  assert.equal(profile.readiness.score, "UNKNOWN");
  assert.deepEqual(profile.provenance.confidence, { body: "LOW", strength: "LOW", readiness: "LOW" });
});

test("buildAthleteProfile: ohne Profil bleiben provenance.inputs trotzdem an den echten Zählern (§103)", () => {
  const profile = buildAthleteProfile({
    profile: null,
    equipment: {},
    exercises: EXERCISES,
    bodyMeasurements: [{ date: "2026-09-01", body_mass_kg: 80 }],
    benchmarks: [],
    setLogs: [{ exercise_id: "dumbbell_bench_press", timestamp: daysAgoIso(1), load_each_kg: 20, reps: 8 }],
    sessions: [],
    recoveryLogs: [{ date: "2026-09-23" }],
    now,
  });

  assert.equal(profile.provenance.builtAt, now.toISOString());
  assert.equal(profile.provenance.inputs.setLogCount, 1);
  assert.equal(profile.provenance.inputs.recoveryLogCount, 1);
  assert.equal(profile.provenance.inputs.lastMeasurementDate, "2026-09-01");
  assert.equal(typeof profile.provenance.version, "string");
  // Keine Ableitung ohne Profil, trotz vorhandener Rohdaten (§103 "nichts wird geraten").
  assert.equal(profile.strength.overallLevel, null);
});

function session({ daysAgo, dayType, id }) {
  return {
    id,
    date: daysAgoDateStr(daysAgo),
    day_type: dayType,
    completed: true,
    exercise_id: "dumbbell_bench_press",
    actual_time: daysAgoIso(daysAgo),
    started_at: daysAgoIso(daysAgo),
    duration_seconds: 120,
  };
}

function setLog({ sessionId, daysAgo, loadEachKg }) {
  return {
    id: `log-${sessionId}`,
    session_id: sessionId,
    set_index: 0,
    exercise_id: "dumbbell_bench_press",
    variation_id: "flat_bench",
    load_each_kg: loadEachKg,
    total_external_load_kg: loadEachKg * 2,
    reps: 8,
    rir: 2,
    technique_score: "good",
    pain_score: "none",
    timestamp: daysAgoIso(daysAgo),
  };
}

// 4 Wochen Bankdrücken, gleichmäßig steigende Last (20 -> 24 kg), plus Körpermessungen und ein
// heutiges Recovery-Log - der Smoke-Test aus dem SDD-Plan für Task 9/10.
const trainingWeeks = [
  { daysAgo: 28, load: 20, dayType: "A" },
  { daysAgo: 21, load: 21, dayType: "B" },
  { daysAgo: 14, load: 22, dayType: "A" },
  { daysAgo: 7, load: 23, dayType: "B" },
  { daysAgo: 0, load: 24, dayType: "A" },
];

const sessions = trainingWeeks.map((week, i) => session({ daysAgo: week.daysAgo, dayType: week.dayType, id: `s-${i}` }));
const setLogs = trainingWeeks.map((week, i) => setLog({ sessionId: `s-${i}`, daysAgo: week.daysAgo, loadEachKg: week.load }));

const bodyMeasurements = [28, 24, 20, 16, 10, 3].map((daysAgo, i) => ({
  date: daysAgoDateStr(daysAgo),
  body_mass_kg: 80 - i * 0.2,
}));

const recoveryLogs = [
  {
    date: daysAgoDateStr(0),
    sleep_quality_1_to_5: 4,
    general_fatigue_1_to_5: 2,
    muscle_soreness_0_to_10: 2,
    joint_pain_0_to_10: 0,
  },
];

const equipment = { dumbbells: { available: true }, bench: { available: true }, pullup_bar: { available: true } };

const beginnerProfile = {
  age: 30,
  age_recorded_at: "2024-09-23", // exakt 2 Jahre vor `now` -> age wird auf 32 fortgeschrieben
  body_mass_kg: 80,
  height_cm: 180,
  training_experience: "beginner",
  primary_goal: "mixed",
  updated_at: daysAgoIso(30),
};

test("buildAthleteProfile: 4-Wochen-Fixture Bankdrücken -> sinnvolles Kraftlevel, Trainingsalter, Tagesform (§103)", () => {
  const profile = buildAthleteProfile({
    profile: beginnerProfile,
    equipment,
    exercises: EXERCISES,
    bodyMeasurements,
    benchmarks: [],
    setLogs,
    sessions,
    recoveryLogs,
    now,
  });

  // age + volle Jahre seit age_recorded_at (§103)
  assert.equal(profile.static.age, 32);
  assert.equal(profile.static.ageConfidence, "HIGH");

  const benchPress = profile.strength.byExercise.dumbbell_bench_press;
  assert.ok(benchPress, "dumbbell_bench_press sollte in byExercise auftauchen");
  assert.equal(benchPress.level, "intermediate");
  assert.equal(benchPress.maxReps28d, 8);
  assert.ok(benchPress.e1rmTotalKg > 0);

  // Erste reguläre Session lag genau 28 Tage zurück -> Woche 5 (floor(28/7)+1).
  assert.equal(profile.trainingStatus.trainingAgeWeeks, 5);
  assert.equal(profile.trainingStatus.firstTrainingDate, daysAgoDateStr(28));

  assert.equal(profile.readiness.score, "NORMAL");
  assert.equal(profile.readiness.todayLogged, true);
  assert.ok(Array.isArray(profile.readiness.deloadRecommendedFor));
  assert.ok(Array.isArray(profile.readiness.plateauSuspectedFor));
  // Stetig steigende Last -> weder Plateau noch Deload-Empfehlung für diese Übung.
  assert.equal(profile.readiness.deloadRecommendedFor.includes("dumbbell_bench_press"), false);
  assert.equal(profile.readiness.plateauSuspectedFor.includes("dumbbell_bench_press"), false);

  assert.equal(typeof profile.provenance.version, "string");
  assert.ok(profile.provenance.version.length > 0);
  assert.equal(profile.provenance.confidence.body, "HIGH");
  // Nur ein Bewegungsmuster (horizontal_push) klassifiziert -> overallLevel bleibt null
  // (Median braucht mindestens 2 Muster, §103), also LOW statt MEDIUM.
  assert.equal(profile.provenance.confidence.strength, "LOW");
  assert.equal(profile.provenance.confidence.readiness, "HIGH");
});
