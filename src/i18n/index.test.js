import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { evaluateExercise } from "../domain/progression.js";
import { GOAL_STATUS } from "../domain/goals.js";
import { STRENGTH_LEVELS } from "../domain/athlete/strengthLevel.js";
import { trendConfidence } from "../domain/metrics.js";
import { getReadiness } from "../domain/athlete/readiness.js";
import { getWarmupPlan } from "../domain/warmup.js";
import { prescribeSession } from "../domain/athlete/prescribeSession.js";

// Spec 2026-09-23-athlete-model-projections-ui-design.md, Phase 5 (i18n-Sweep): de.json/en.json
// (and exercises.de.json/exercises.en.json) must stay in lockstep - a key added to one locale and
// forgotten in the other silently falls back (fallbackLocale: "en", see i18n/index.js) instead of
// failing loudly. Reads the JSON files directly (no Vue/vue-i18n import) so this test has no
// dependency on a DOM/localStorage/navigator environment.
const dir = path.dirname(fileURLToPath(import.meta.url));

function readJson(name) {
  return JSON.parse(readFileSync(path.join(dir, name), "utf8"));
}

function leafPaths(obj, prefix = "") {
  const out = [];
  for (const [key, value] of Object.entries(obj)) {
    const p = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      out.push(...leafPaths(value, p));
    } else {
      out.push(p);
    }
  }
  return out;
}

function assertSameKeySets(a, b, labelA, labelB) {
  const keysA = new Set(leafPaths(a));
  const keysB = new Set(leafPaths(b));
  const onlyInA = [...keysA].filter((k) => !keysB.has(k)).sort();
  const onlyInB = [...keysB].filter((k) => !keysA.has(k)).sort();
  assert.deepEqual(onlyInA, [], `nur in ${labelA}, fehlt in ${labelB}`);
  assert.deepEqual(onlyInB, [], `nur in ${labelB}, fehlt in ${labelA}`);
}

function assertNoEmptyStringValues(obj, label) {
  const empty = leafPaths(obj).filter((key) => {
    const value = key.split(".").reduce((o, k) => o[k], obj);
    return value === "";
  });
  assert.deepEqual(empty, [], `${label} enthält leere String-Werte: ${empty.join(", ")}`);
}

function hasKey(obj, dottedKey) {
  return dottedKey.split(".").every((part) => {
    if (obj == null || typeof obj !== "object" || !(part in obj)) return false;
    obj = obj[part];
    return true;
  });
}

// Fix round 1 (Review-Fund): a Task 31 sweep deleted 5 keys that ARE reachable, just not via a
// literal string or a `prefix.${` template - prescription.reason.rampInWeek{1,2,3} is built as
// `` `prescription.reason.rampInWeek${rampIn.week}` `` (no "." right before "${") and
// progress.trend.confidence{Low,Medium,High} is built by capitalizing a runtime enum value
// (`progress.trend.confidence${c.charAt(0)}${c.slice(1).toLowerCase()}`, see TrainingView.vue).
// A static grep-based sweep can't safely enumerate these, so instead of trusting a smarter regex,
// this drives the actual exported domain functions that emit i18n keys and asserts every key they
// can produce exists in BOTH locales - the sweep script itself is not the source of truth here.


test("i18n: de.json und en.json haben identische Key-Sets", () => {
  const de = readJson("de.json");
  const en = readJson("en.json");
  assertSameKeySets(de, en, "de.json", "en.json");
});

test("i18n: exercises.de.json und exercises.en.json haben identische Key-Sets", () => {
  const de = readJson("exercises.de.json");
  const en = readJson("exercises.en.json");
  assertSameKeySets(de, en, "exercises.de.json", "exercises.en.json");
});

test("i18n: keine der vier JSON-Dateien enthält einen leeren String-Wert", () => {
  for (const file of ["de.json", "en.json", "exercises.de.json", "exercises.en.json"]) {
    assertNoEmptyStringValues(readJson(file), file);
  }
});

function assertReasonKeysExistInBoth(keys, label) {
  const de = readJson("de.json");
  const en = readJson("en.json");
  assert.ok(keys.length > 0, `${label}: keine Keys gesammelt - Test-Fixture prüft nichts`);
  for (const key of keys) {
    assert.ok(hasKey(de, key), `${label}: "${key}" fehlt in de.json`);
    assert.ok(hasKey(en, key), `${label}: "${key}" fehlt in en.json`);
  }
}

// (a) prescribeSession's `reasons` (README §103/§105): Rampen-Wochen 1-3, Tagesform LOW, Deload,
// beide Blockier-Fälle (Schmerz/Lastreduktion) - fixture wie in prescribeSession.test.js.
test("i18n: alle von prescribeSession() erzeugten reason-Keys existieren in de.json und en.json", () => {
  const exercise = {
    id: "dumbbell_bench_press",
    movement_pattern: "horizontal_push",
    rep_range_strength: [5, 8],
    rep_range_volume: [8, 15],
    default_rir_strength: [2, 3],
    default_rir_volume: [1, 3],
  };
  function athleteWith(overrides = {}) {
    return {
      static: { trainingExperience: null },
      strength: { byPattern: {}, overallLevel: null },
      trainingStatus: { rampIn: { active: false, week: null, sets: null, rirRange: null } },
      readiness: { score: "NORMAL", todayLogged: true, reasons: [] },
      ...overrides,
    };
  }

  const reasons = new Set();
  for (const week of [1, 2, 3]) {
    const athlete = athleteWith({ trainingStatus: { rampIn: { active: true, week, sets: 1, rirRange: [3, 4] } } });
    prescribeSession({ athlete, exercise, dayType: "A", deloadActive: false }).reasons.forEach((r) => reasons.add(r));
  }
  prescribeSession({
    athlete: athleteWith({ readiness: { score: "LOW", todayLogged: true, reasons: [] } }),
    exercise,
    dayType: "A",
    deloadActive: false,
  }).reasons.forEach((r) => reasons.add(r));
  prescribeSession({ athlete: athleteWith(), exercise, dayType: "A", deloadActive: true }).reasons.forEach((r) =>
    reasons.add(r),
  );
  prescribeSession({
    athlete: athleteWith(),
    exercise,
    dayType: "A",
    deloadActive: false,
    lastExposureStatus: "PAUSED_PAIN",
  }).reasons.forEach((r) => reasons.add(r));
  prescribeSession({
    athlete: athleteWith(),
    exercise,
    dayType: "A",
    deloadActive: false,
    loadStatus: "LOAD_REDUCTION_RECOMMENDED",
  }).reasons.forEach((r) => reasons.add(r));

  assertReasonKeysExistInBoth([...reasons], "prescribeSession");
});

// (a) getWarmupPlan's `reasons` (README §104): jeder der 9 möglichen Gründe, über mehrere gezielte
// Kontext-/Athleten-Kombinationen ausgelöst (siehe Kommentare in warmup.js#computeTier).
test("i18n: alle von getWarmupPlan() erzeugten reason-Keys existieren in de.json und en.json", () => {
  const exercise = { movement_pattern: "knee_dominant", progression_type: "load" };
  const equipment = { dumbbells: { increment_kg: 2 } };

  const reasons = new Set();
  getWarmupPlan({
    exercise: { movement_pattern: "horizontal_push", progression_type: "load" },
    workingLoadKg: 20,
    equipment,
    athlete: null,
    context: { setsLoggedToday: 0, localHour: 8 },
  }).reasons.forEach((r) => reasons.add(r));
  getWarmupPlan({
    exercise,
    workingLoadKg: 20,
    equipment,
    athlete: {
      static: { age: 55 },
      strength: { byPattern: { knee_dominant: { level: "advanced" } } },
      readiness: { score: "NORMAL" },
    },
    context: { setsLoggedToday: 1, localHour: 14, minutesSinceLastSet: 30 },
  }).reasons.forEach((r) => reasons.add(r));
  getWarmupPlan({
    exercise,
    workingLoadKg: 20,
    equipment,
    athlete: { readiness: { score: "LOW" } },
    context: { setsLoggedToday: 1, localHour: 14, lastPainScore: "moderate" },
  }).reasons.forEach((r) => reasons.add(r));
  getWarmupPlan({
    exercise,
    workingLoadKg: 20,
    equipment,
    athlete: null,
    context: { deloadActive: true },
  }).reasons.forEach((r) => reasons.add(r));

  assertReasonKeysExistInBoth([...reasons], "getWarmupPlan");
});

// (a) getReadiness's `reasons` (README §105): jeder der 4 möglichen Gründe einzeln isoliert.
test("i18n: alle von getReadiness() erzeugten reason-Keys existieren in de.json und en.json", () => {
  const now = new Date("2026-09-24T08:00:00");
  const neutral = { sleep_quality_1_to_5: 5, general_fatigue_1_to_5: 1, muscle_soreness_0_to_10: 0, joint_pain_0_to_10: 0 };

  const reasons = new Set();
  getReadiness({
    recoveryLogs: [{ date: "2026-09-24", ...neutral, sleep_quality_1_to_5: 1, general_fatigue_1_to_5: 4 }],
    now,
  }).reasons.forEach((r) => reasons.add(r));
  getReadiness({
    recoveryLogs: [{ date: "2026-09-24", ...neutral, muscle_soreness_0_to_10: 8 }],
    now,
  }).reasons.forEach((r) => reasons.add(r));
  getReadiness({
    recoveryLogs: [{ date: "2026-09-24", ...neutral, joint_pain_0_to_10: 6 }],
    now,
  }).reasons.forEach((r) => reasons.add(r));
  getReadiness({
    recoveryLogs: [
      { date: "2026-09-24", ...neutral, general_fatigue_1_to_5: 4 },
      { date: "2026-09-23", ...neutral, general_fatigue_1_to_5: 4 },
      { date: "2026-09-22", ...neutral },
    ],
    now,
  }).reasons.forEach((r) => reasons.add(r));

  assertReasonKeysExistInBoth([...reasons], "getReadiness");
});

// (b) progress.trend.confidence{Low,Medium,High} - built by capitalizing the runtime enum value
// trendConfidence() returns (see TrainingView.vue's confidenceKey()); replicated here since that
// transform lives in a .vue file this test can't import.
test("i18n: progress.trend.confidence{Low,Medium,High} existieren für jeden trendConfidence()-Wert", () => {
  function confidenceKey(confidence) {
    return `progress.trend.confidence${confidence.charAt(0)}${confidence.slice(1).toLowerCase()}`;
  }
  const values = [trendConfidence(0), trendConfidence(4), trendConfidence(8)];
  assert.deepEqual(new Set(values), new Set(["LOW", "MEDIUM", "HIGH"]), "trendConfidence() deckt nicht mehr alle 3 Stufen ab");
  assertReasonKeysExistInBoth(values.map(confidenceKey), "progress.trend.confidence");
});

// (c) goals.status.* für jeden GOAL_STATUS-Wert, athlete.level.* für jeden STRENGTH_LEVELS-Wert,
// training.status.* für jeden von evaluateExercise() zurückgegebenen Progressions-Status.
test("i18n: goals.status.*, athlete.level.* und training.status.* decken alle Enum-Werte ab", () => {
  assertReasonKeysExistInBoth(
    GOAL_STATUS.map((s) => `goals.status.${s}`),
    "goals.status",
  );
  assertReasonKeysExistInBoth(
    STRENGTH_LEVELS.map((l) => `athlete.level.${l}`),
    "athlete.level",
  );

  const rules = { lowerReps: 5, upperReps: 8, targetRir: 2 };
  const exposure = (sets) => ({ sets: sets.map(([reps, rir, technique = "good", pain = "none"]) => ({ reps, rir, technique, pain })) });
  const statuses = new Set([
    evaluateExercise([], rules).status, // TRAINING (leere History)
    evaluateExercise([exposure([[3, 0]])], rules).status, // LOAD_REDUCTION_RECOMMENDED
    evaluateExercise([exposure([[8, 2], [8, 2]]), exposure([[8, 2], [8, 3]])], rules).status, // READY_TO_PROGRESS
    evaluateExercise([exposure([[8, 2, "good", "severe"]])], rules).status, // PAUSED_PAIN
  ]);
  assert.deepEqual(
    statuses,
    new Set(["TRAINING", "LOAD_REDUCTION_RECOMMENDED", "READY_TO_PROGRESS", "PAUSED_PAIN"]),
    "evaluateExercise() deckt nicht mehr alle 4 Status ab",
  );
  assertReasonKeysExistInBoth(
    [...statuses].map((s) => `training.status.${s}`),
    "training.status",
  );
});
