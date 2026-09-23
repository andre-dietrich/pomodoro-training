import { test } from "node:test";
import assert from "node:assert/strict";
import { prescribeSession } from "./prescribeSession.js";

// Übung wie im echten Datensatz (src/data/exercises.js#dumbbell_bench_press): Tag A liefert
// 5-8 Wdh @RIR2-3, Basis-Pause 150s (kein Accessory-Muster).
const exercise = {
  id: "dumbbell_bench_press",
  movement_pattern: "horizontal_push",
  rep_range_strength: [5, 8],
  rep_range_volume: [8, 15],
  default_rir_strength: [2, 3],
  default_rir_volume: [1, 3],
};

const accessoryExercise = {
  id: "lateral_raise",
  movement_pattern: "shoulder_accessory",
  rep_range_strength: [10, 15],
  rep_range_volume: [10, 15],
  default_rir_strength: [1, 2],
  default_rir_volume: [1, 2],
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

test("prescribeSession: athlete=null -> nur Basis-Vorgabe, keine Gruende (§103)", () => {
  const result = prescribeSession({ athlete: null, exercise, dayType: "A", deloadActive: false });
  assert.deepEqual(result.display, { repRange: [5, 8], rirRange: [2, 3], sets: 2, restSeconds: 150 });
  assert.deepEqual(result.evaluationRules, { lowerReps: 5, upperReps: 8, targetRir: 2 });
  assert.deepEqual(result.reasons, []);
  assert.deepEqual(result.adaptations, { rampIn: null, readiness: null, deload: false, blockedBy: null });
});

test("prescribeSession: neutraler Athlet ohne Rampe/Tagesform -> Basis-Vorgabe unveraendert (§103)", () => {
  const athlete = athleteWith();
  const result = prescribeSession({ athlete, exercise, dayType: "A", deloadActive: false });
  assert.deepEqual(result.display, { repRange: [5, 8], rirRange: [2, 3], sets: 2, restSeconds: 150 });
  assert.deepEqual(result.reasons, []);
  assert.equal(result.adaptations.rampIn, null);
  assert.equal(result.adaptations.readiness, null);
});

test("prescribeSession: Pausen-Mapping nach Kraftlevel des Bewegungsmusters (§103)", () => {
  const untrained = athleteWith({ strength: { byPattern: { horizontal_push: { level: "untrained" } }, overallLevel: null } });
  const advanced = athleteWith({ strength: { byPattern: { horizontal_push: { level: "advanced" } }, overallLevel: null } });
  assert.equal(prescribeSession({ athlete: untrained, exercise, dayType: "A", deloadActive: false }).display.restSeconds, 120);
  assert.equal(prescribeSession({ athlete: advanced, exercise, dayType: "A", deloadActive: false }).display.restSeconds, 180);
});

test("prescribeSession: overallLevel greift, wenn kein Pattern-Level bekannt ist (§103)", () => {
  const athlete = athleteWith({ strength: { byPattern: {}, overallLevel: "intermediate" } });
  assert.equal(prescribeSession({ athlete, exercise, dayType: "A", deloadActive: false }).display.restSeconds, 180);
});

test("prescribeSession: Accessory-Uebung immer 90s Pause, unabhaengig von Kraftlevel (§103)", () => {
  const athlete = athleteWith({ strength: { byPattern: { shoulder_accessory: { level: "advanced" } }, overallLevel: null } });
  const result = prescribeSession({ athlete, exercise: accessoryExercise, dayType: "A", deloadActive: false });
  assert.equal(result.display.restSeconds, 90);
});

// §98 Test 6 / §23: Rampen-Woche 1 -> 1 Arbeitssatz, RIR 3-4.
test("prescribeSession: Rampe Woche 1 -> 1 Satz, RIR [3,4] (§23/§98 Test 6)", () => {
  const athlete = athleteWith({
    static: { trainingExperience: "beginner" },
    trainingStatus: { rampIn: { active: true, week: 1, sets: 1, rirRange: [3, 4] } },
  });
  const result = prescribeSession({ athlete, exercise, dayType: "A", deloadActive: false });
  assert.deepEqual(result.display, { repRange: [5, 8], rirRange: [3, 4], sets: 1, restSeconds: 150 });
  assert.deepEqual(result.reasons, ["prescription.reason.rampInWeek1"]);
  assert.equal(result.adaptations.rampIn, 1);
  assert.deepEqual(result.evaluationRules, { lowerReps: 5, upperReps: 8, targetRir: 2 });
});

test("prescribeSession: Rampe Woche 2/3 setzen den passenden Grund-Key (§23)", () => {
  const week2 = athleteWith({
    static: { trainingExperience: "beginner" },
    trainingStatus: { rampIn: { active: true, week: 2, sets: 1, rirRange: [2, 3] } },
  });
  const week3 = athleteWith({
    static: { trainingExperience: "beginner" },
    trainingStatus: { rampIn: { active: true, week: 3, sets: 2, rirRange: [2, 3] } },
  });
  assert.deepEqual(prescribeSession({ athlete: week2, exercise, dayType: "A", deloadActive: false }).reasons, [
    "prescription.reason.rampInWeek2",
  ]);
  assert.deepEqual(prescribeSession({ athlete: week3, exercise, dayType: "A", deloadActive: false }).reasons, [
    "prescription.reason.rampInWeek3",
  ]);
});

// §98 Test 7 / §105: Tagesform LOW passt nur die Anzeige an, die Bewertungsregeln bleiben Basis.
test("prescribeSession: Tagesform LOW -> 1 Satz, RIR-Zielband +1, Pause 180s, evaluationRules unveraendert (§105/§98 Test 7)", () => {
  const athlete = athleteWith({
    readiness: { score: "LOW", todayLogged: true, reasons: ["readiness.reason.jointPain"] },
  });
  const result = prescribeSession({ athlete, exercise, dayType: "A", deloadActive: false });
  assert.deepEqual(result.display, { repRange: [5, 8], rirRange: [3, 4], sets: 1, restSeconds: 180 });
  assert.deepEqual(result.evaluationRules, { lowerReps: 5, upperReps: 8, targetRir: 2 });
  assert.deepEqual(result.reasons, ["prescription.reason.readinessLow", "readiness.reason.jointPain"]);
  assert.equal(result.adaptations.readiness, "LOW");
});

// Fix round 1 (Review): applyReadiness kennt das Bewegungsmuster nicht und würde blind +30s
// aufaddieren - §103 verlangt aber, dass Accessory-Übungen IMMER 90s bekommen, auch unter
// Tagesform LOW. RIR/Sätze werden trotzdem ganz normal angepasst (nur restSeconds ist die Ausnahme).
test("prescribeSession: Accessory-Uebung bleibt bei 90s Pause auch unter Tagesform LOW (§103/§105)", () => {
  const athlete = athleteWith({
    readiness: { score: "LOW", todayLogged: true, reasons: ["readiness.reason.jointPain"] },
  });
  const result = prescribeSession({ athlete, exercise: accessoryExercise, dayType: "A", deloadActive: false });
  assert.equal(result.display.restSeconds, 90);
  // RIR-Zielband/Sätze werden trotzdem ganz normal angepasst - nur die Pause bleibt fix.
  assert.deepEqual(result.display.rirRange, [2, 3]);
  assert.equal(result.display.sets, 1);
  assert.equal(result.adaptations.readiness, "LOW");
});

// Fix round 1 (Review): Pausen-Cap bei Tagesform LOW je nach Kraftlevel des Bewegungsmusters.
test("prescribeSession: Pausen-Cap bei Tagesform LOW haengt vom Kraftlevel ab (§103/§105)", () => {
  const readinessLow = { score: "LOW", todayLogged: true, reasons: ["readiness.reason.jointPain"] };
  const intermediate = athleteWith({
    strength: { byPattern: { horizontal_push: { level: "intermediate" } }, overallLevel: null },
    readiness: readinessLow,
  });
  const untrained = athleteWith({
    strength: { byPattern: { horizontal_push: { level: "untrained" } }, overallLevel: null },
    readiness: readinessLow,
  });
  // intermediate: Basis 180s + 30s, gedeckelt bei 180s (§103 Cap).
  assert.equal(
    prescribeSession({ athlete: intermediate, exercise, dayType: "A", deloadActive: false }).display.restSeconds,
    180,
  );
  // untrained: Basis 120s + 30s = 150s (kein Cap noetig).
  assert.equal(
    prescribeSession({ athlete: untrained, exercise, dayType: "A", deloadActive: false }).display.restSeconds,
    150,
  );
});

// Pflicht-Test aus dem Task-Brief: evaluationRules bleiben unter Rampe UND Tagesform LOW invariant.
test("prescribeSession: evaluationRules unveraendert unter Tagesform LOW und Rampe (§105 Punkt 4)", () => {
  const athlete = athleteWith({
    static: { trainingExperience: "beginner" },
    trainingStatus: { rampIn: { active: true, week: 1, sets: 1, rirRange: [3, 4] } },
    readiness: { score: "LOW", todayLogged: true, reasons: ["readiness.reason.soreness"] },
  });
  const result = prescribeSession({ athlete, exercise, dayType: "A", deloadActive: false });
  // Eine 8/8 @2/2-Leistung muss weiterhin READY_TO_PROGRESS werten, nicht großzügiger (§98 Test 7) -
  // das gilt nur, wenn evaluationRules exakt die Basisregeln bleiben.
  assert.deepEqual(result.evaluationRules, { lowerReps: 5, upperReps: 8, targetRir: 2 });
  // Rampe zuerst (Sätze 1, RIR [3,4]), danach Tagesform LOW obendrauf: RIR-Cap 4 greift, Sätze bleiben
  // am Floor 1, Pause 150 -> 180 (Basis-Pause + 30, Cap).
  assert.deepEqual(result.display, { repRange: [5, 8], rirRange: [4, 4], sets: 1, restSeconds: 180 });
  assert.deepEqual(result.reasons, [
    "prescription.reason.rampInWeek1",
    "prescription.reason.readinessLow",
    "readiness.reason.soreness",
  ]);
  assert.equal(result.adaptations.rampIn, 1);
  assert.equal(result.adaptations.readiness, "LOW");
});

// §98 Test 9 / §55: Deload schlägt Rampe - die Rampen-Tabelle wird NICHT angewendet.
test("prescribeSession: Deload schlaegt Rampe, keine Rampen-Anwendung (§55/§98 Test 9)", () => {
  const athlete = athleteWith({
    static: { trainingExperience: "beginner" },
    trainingStatus: { rampIn: { active: true, week: 1, sets: 1, rirRange: [3, 4] } },
  });
  const result = prescribeSession({ athlete, exercise, dayType: "A", deloadActive: true, baseSets: 2 });
  // §55: RIR fix 4 (DELOAD_PARAMETERS.targetRir, nicht die Rampen-RIR [3,4]), Sätze -50% (2 -> 1) -
  // kommt bereits aus getTargetForExercise/getSetsPerBlock, die Rampen-Tabelle wird NICHT angewendet.
  assert.deepEqual(result.display, { repRange: [5, 8], rirRange: [4, 4], sets: 1, restSeconds: 150 });
  assert.equal(result.adaptations.deload, true);
  assert.equal(result.adaptations.rampIn, null);
  assert.deepEqual(result.reasons, ["prescription.reason.deload"]);
  // evaluationRules kommen aus getTargetForExercise(..., deloadActive) - während eines Deloads ist
  // das bereits die Deload-RIR (4), nicht die normale Plan-RIR (§55: "Bewertungsregeln bleiben
  // Basisregeln des Trainingsplans", und der Deload IST für diese Session die Basisregel).
  assert.deepEqual(result.evaluationRules, { lowerReps: 5, upperReps: 8, targetRir: 4 });
});

// §105 Vorrang 1 / §56/§79: Schmerz-Historie blockiert jede Adaption.
test("prescribeSession: lastExposureStatus PAUSED_PAIN blockiert Rampe/Tagesform (§56/§79)", () => {
  const athlete = athleteWith({
    static: { trainingExperience: "beginner" },
    trainingStatus: { rampIn: { active: true, week: 1, sets: 1, rirRange: [3, 4] } },
    readiness: { score: "LOW", todayLogged: true, reasons: ["readiness.reason.jointPain"] },
  });
  const result = prescribeSession({
    athlete,
    exercise,
    dayType: "A",
    deloadActive: false,
    lastExposureStatus: "PAUSED_PAIN",
  });
  assert.deepEqual(result.display, { repRange: [5, 8], rirRange: [2, 3], sets: 2, restSeconds: 150 });
  assert.deepEqual(result.reasons, ["prescription.reason.blockedByPain"]);
  assert.deepEqual(result.adaptations, { rampIn: null, readiness: null, deload: false, blockedBy: "pain" });
});

test("prescribeSession: loadStatus LOAD_REDUCTION_RECOMMENDED blockiert Rampe/Tagesform (§56/§79)", () => {
  const athlete = athleteWith({
    static: { trainingExperience: "beginner" },
    trainingStatus: { rampIn: { active: true, week: 1, sets: 1, rirRange: [3, 4] } },
  });
  const result = prescribeSession({
    athlete,
    exercise,
    dayType: "A",
    deloadActive: false,
    loadStatus: "LOAD_REDUCTION_RECOMMENDED",
  });
  assert.deepEqual(result.display, { repRange: [5, 8], rirRange: [2, 3], sets: 2, restSeconds: 150 });
  assert.deepEqual(result.reasons, ["prescription.reason.blockedByLoadReduction"]);
  assert.deepEqual(result.adaptations, { rampIn: null, readiness: null, deload: false, blockedBy: "loadReduction" });
});

test("prescribeSession: PAUSED_PAIN hat Vorrang vor Deload (Vorrang 1 vor 2, §105)", () => {
  const athlete = athleteWith();
  const result = prescribeSession({
    athlete,
    exercise,
    dayType: "A",
    deloadActive: true,
    lastExposureStatus: "PAUSED_PAIN",
  });
  assert.equal(result.adaptations.blockedBy, "pain");
  assert.equal(result.adaptations.deload, false);
});

test("prescribeSession: §28/§30 Basisregeln (Tag B) fliessen unveraendert in evaluationRules ein", () => {
  const athlete = athleteWith();
  const result = prescribeSession({ athlete, exercise, dayType: "B", deloadActive: false });
  assert.deepEqual(result.evaluationRules, { lowerReps: 8, upperReps: 15, targetRir: 1 });
});
