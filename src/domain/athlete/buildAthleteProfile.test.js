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

function session({ daysAgo, dayType, id, exerciseId = "dumbbell_bench_press" }) {
  return {
    id,
    date: daysAgoDateStr(daysAgo),
    day_type: dayType,
    completed: true,
    exercise_id: exerciseId,
    actual_time: daysAgoIso(daysAgo),
    started_at: daysAgoIso(daysAgo),
    duration_seconds: 120,
  };
}

function setLog({
  sessionId,
  daysAgo,
  loadEachKg,
  exerciseId = "dumbbell_bench_press",
  variationId = "flat_bench",
  reps = 8,
  rir = 2,
}) {
  return {
    id: `log-${sessionId}`,
    session_id: sessionId,
    set_index: 0,
    exercise_id: exerciseId,
    variation_id: variationId,
    load_each_kg: loadEachKg,
    total_external_load_kg: loadEachKg * 2,
    reps,
    rir,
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
  // Heute geloggt, aber nur 1 Recovery-Log insgesamt (< 3 in den letzten 7 Tagen) -> MEDIUM,
  // nicht HIGH (Review-Fund Task 10, controller ruling).
  assert.equal(profile.provenance.confidence.readiness, "MEDIUM");
});

test("buildAthleteProfile: profile gesetzt, equipment null (Onboarding vor Equipment-Erfassung) -> kein Throw, gültiges Modell (§103, Review-Fund Task 10)", () => {
  const profile = buildAthleteProfile({
    profile: beginnerProfile,
    equipment: null,
    exercises: EXERCISES,
    bodyMeasurements: [],
    benchmarks: [],
    setLogs: [],
    sessions: [],
    recoveryLogs: [],
    now,
  });

  assert.ok(profile);
  assert.equal(profile.static.age, 32);
  assert.equal(
    profile.trainingStatus.adherence28d === null || typeof profile.trainingStatus.adherence28d === "number",
    true,
  );
});

test("buildAthleteProfile: provenance.version ändert sich mit einem neuen Benchmark-Eintrag, auch bei gleichem `now` (§103, Review-Fund Task 10)", () => {
  const withoutBenchmark = buildAthleteProfile({
    profile: beginnerProfile,
    equipment,
    exercises: EXERCISES,
    bodyMeasurements: [],
    benchmarks: [],
    setLogs: [],
    sessions: [],
    recoveryLogs: [],
    now,
  });

  const withBenchmark = buildAthleteProfile({
    profile: beginnerProfile,
    equipment,
    exercises: EXERCISES,
    bodyMeasurements: [],
    benchmarks: [{ date: "2026-09-20", body_mass_kg: 79 }],
    setLogs: [],
    sessions: [],
    recoveryLogs: [],
    now,
  });

  assert.notEqual(withBenchmark.provenance.version, withoutBenchmark.provenance.version);
});

// Review-Fund Task 10 (§103, controller ruling): confidence.strength/readiness brauchen eine
// mittlere Datenlage, um MEDIUM statt LOW/HIGH zu treffen - zwei Bewegungsmuster mit je 4 validen
// 3-10-Wdh-Sätzen (trendConfidence(4) = MEDIUM, keine Übung erreicht HIGH), plus nur der heutige
// Recovery-Log (< 3 Logs in den letzten 7 Tagen).
test("buildAthleteProfile: confidence.strength/readiness MEDIUM bei mittlerer Datenlage (§103, Review-Fund Task 10)", () => {
  const benchOffsets = [21, 14, 7, 0];
  const rowOffsets = [20, 13, 6, 1];

  const mediumSessions = [
    ...benchOffsets.map((daysAgo, i) => session({ daysAgo, dayType: "A", id: `medium-bench-${i}` })),
    ...rowOffsets.map((daysAgo, i) =>
      session({ daysAgo, dayType: "A", id: `medium-row-${i}`, exerciseId: "dumbbell_row" }),
    ),
  ];
  const mediumSetLogs = [
    ...benchOffsets.map((daysAgo, i) => setLog({ sessionId: `medium-bench-${i}`, daysAgo, loadEachKg: 20 + i })),
    ...rowOffsets.map((daysAgo, i) =>
      setLog({
        sessionId: `medium-row-${i}`,
        daysAgo,
        loadEachKg: 15 + i,
        exerciseId: "dumbbell_row",
        variationId: "standard",
      }),
    ),
  ];

  const profile = buildAthleteProfile({
    profile: beginnerProfile,
    equipment,
    exercises: EXERCISES,
    bodyMeasurements: [],
    benchmarks: [],
    setLogs: mediumSetLogs,
    sessions: mediumSessions,
    recoveryLogs: [recoveryLogs[0]], // nur der heutige Log
    now,
  });

  assert.notEqual(profile.strength.overallLevel, null);
  assert.equal(profile.strength.byExercise.dumbbell_bench_press.e1rmConfidence, "MEDIUM");
  assert.equal(profile.strength.byExercise.dumbbell_row.e1rmConfidence, "MEDIUM");
  assert.equal(profile.provenance.confidence.strength, "MEDIUM");
  assert.equal(profile.provenance.confidence.readiness, "MEDIUM");
});

// Review-Fund Task 10 (§103, controller ruling): 8 valide 3-10-Wdh-Sätze für eine Übung
// (trendConfidence(8) = HIGH) plus 3 Recovery-Logs innerhalb der letzten 7 Tage (inkl. heute)
// treiben beide Konfidenzen auf HIGH.
test("buildAthleteProfile: confidence.strength/readiness HIGH bei ausreichend Datenpunkten (§103, Review-Fund Task 10)", () => {
  const benchOffsets = [27, 24, 21, 18, 14, 10, 7, 3];

  const highSessions = [
    ...benchOffsets.map((daysAgo, i) => session({ daysAgo, dayType: "A", id: `high-bench-${i}` })),
    session({ daysAgo: 5, dayType: "A", id: "high-row-0", exerciseId: "dumbbell_row" }),
  ];
  const highSetLogs = [
    ...benchOffsets.map((daysAgo, i) => setLog({ sessionId: `high-bench-${i}`, daysAgo, loadEachKg: 20 + i })),
    setLog({
      sessionId: "high-row-0",
      daysAgo: 5,
      loadEachKg: 16,
      exerciseId: "dumbbell_row",
      variationId: "standard",
    }),
  ];
  const highRecoveryLogs = [0, 1, 2].map((daysAgo) => ({
    date: daysAgoDateStr(daysAgo),
    sleep_quality_1_to_5: 4,
    general_fatigue_1_to_5: 2,
    muscle_soreness_0_to_10: 2,
    joint_pain_0_to_10: 0,
  }));

  const profile = buildAthleteProfile({
    profile: beginnerProfile,
    equipment,
    exercises: EXERCISES,
    bodyMeasurements: [],
    benchmarks: [],
    setLogs: highSetLogs,
    sessions: highSessions,
    recoveryLogs: highRecoveryLogs,
    now,
  });

  assert.notEqual(profile.strength.overallLevel, null);
  assert.equal(profile.strength.byExercise.dumbbell_bench_press.e1rmConfidence, "HIGH");
  assert.equal(profile.provenance.confidence.strength, "HIGH");
  assert.equal(profile.provenance.confidence.readiness, "HIGH");
});

// README §55/§103: fallendes e1RM über die letzten 3 Expositionen + anhaltende Erschöpfung
// (Ø general_fatigue_1_to_5 >= 4 in den letzten 3 Recovery-Logs) -> deloadRecommendedFor enthält
// die betroffene Übung.
test("buildAthleteProfile: fallendes e1RM + anhaltende Erschöpfung -> deloadRecommendedFor enthält die Übung (§55/§103, Review-Fund Task 10)", () => {
  const offsets = [14, 7, 0];
  const deloadSessions = offsets.map((daysAgo, i) =>
    session({ daysAgo, dayType: "A", id: `deload-s-${i}`, exerciseId: "dumbbell_shoulder_press" }),
  );
  const deloadLoads = [24, 22, 20]; // streng fallend über die letzten 3 Expositionen
  const deloadSetLogs = offsets.map((daysAgo, i) =>
    setLog({
      sessionId: `deload-s-${i}`,
      daysAgo,
      loadEachKg: deloadLoads[i],
      exerciseId: "dumbbell_shoulder_press",
      variationId: "standard",
    }),
  );
  const fatigueLogs = [2, 1, 0].map((daysAgo) => ({
    date: daysAgoDateStr(daysAgo),
    sleep_quality_1_to_5: 3,
    general_fatigue_1_to_5: 4,
    muscle_soreness_0_to_10: 2,
    joint_pain_0_to_10: 0,
  }));

  const profile = buildAthleteProfile({
    profile: beginnerProfile,
    equipment,
    exercises: EXERCISES,
    bodyMeasurements: [],
    benchmarks: [],
    setLogs: deloadSetLogs,
    sessions: deloadSessions,
    recoveryLogs: fatigueLogs,
    now,
  });

  assert.ok(profile.readiness.deloadRecommendedFor.includes("dumbbell_shoulder_press"));
});

// README §53/§103: mindestens 4 e1RM-Punkte innerhalb von 28 Tagen mit < 1% Änderung UND
// adherence28d >= 0.8 -> plateauSuspectedFor enthält die Übung. Adherence >= 0.8 braucht hier
// tatsächlich vollständig geloggte A/B-Trainingstage über das ganze 28-Tage-Fenster (nicht nur
// die eine Übung), sonst bleibt `trainingStatus.adherence28d` unter der Plateau-Schwelle.
const DAY_A_IDS = [
  "dumbbell_bench_press",
  "pull_up",
  "bulgarian_split_squat",
  "dumbbell_row",
  "dumbbell_romanian_deadlift",
  "dumbbell_shoulder_press",
];
const DAY_B_IDS = ["push_up", "pull_up", "goblet_squat", "dumbbell_row", "single_leg_romanian_deadlift", "lateral_raise"];
const DAY_TYPE_BY_WEEKDAY = { 0: null, 1: "A", 2: "B", 3: "A", 4: "B", 5: "A", 6: null };

test("buildAthleteProfile: konstante Last über den Trainingsverlauf + hohe Adherence -> plateauSuspectedFor enthält die Übung (§53/§103, Review-Fund Task 10)", () => {
  const windowStart = new Date(now.getTime() - 28 * DAY_MS);
  const plateauSessions = [];
  const plateauSetLogs = [];
  let counter = 0;

  for (let d = new Date(windowStart); d <= now; d.setDate(d.getDate() + 1)) {
    const dayType = DAY_TYPE_BY_WEEKDAY[d.getDay()];
    if (!dayType) continue;
    const ids = dayType === "A" ? DAY_A_IDS : DAY_B_IDS;
    for (const exerciseId of ids) {
      const id = `plateau-s-${counter++}`;
      const iso = new Date(d).toISOString();
      plateauSessions.push({
        id,
        date: toLocalDateString(d),
        day_type: dayType,
        completed: true,
        exercise_id: exerciseId,
        actual_time: iso,
        started_at: iso,
        duration_seconds: 60,
      });
      if (exerciseId === "dumbbell_bench_press") {
        plateauSetLogs.push({
          id: `${id}-log`,
          session_id: id,
          set_index: 0,
          exercise_id: "dumbbell_bench_press",
          variation_id: "flat_bench",
          load_each_kg: 20,
          total_external_load_kg: 40,
          reps: 8,
          rir: 2,
          technique_score: "good",
          pain_score: "none",
          timestamp: iso,
        });
      }
    }
  }

  const profile = buildAthleteProfile({
    profile: beginnerProfile,
    equipment,
    exercises: EXERCISES,
    bodyMeasurements: [],
    benchmarks: [],
    setLogs: plateauSetLogs,
    sessions: plateauSessions,
    recoveryLogs: [],
    now,
  });

  assert.ok(profile.trainingStatus.adherence28d >= 0.8, `adherence28d war ${profile.trainingStatus.adherence28d}`);
  assert.ok(profile.readiness.plateauSuspectedFor.includes("dumbbell_bench_press"));
});
