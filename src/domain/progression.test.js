import { test } from "node:test";
import assert from "node:assert/strict";
import {
  evaluateExercise,
  progressionPercent,
  setNeedsLoadReduction,
  setQualifiesForProgression,
  estimatedRepCapacity,
  historyNeedsLoadReductionForTechnique,
  isValidSet,
  chooseNextDifficultyVariation,
  resolveCurrentVariation,
} from "./progression.js";

const STRENGTH_RULES = { lowerReps: 5, upperReps: 8, targetRir: 2 };

function exposure(sets) {
  return {
    sets: sets.map(([reps, rir, technique = "good", pain = "none"]) => ({
      reps,
      rir,
      technique,
      pain,
    })),
  };
}

test("normale Progression: zwei bestätigte Expositionen -> READY_TO_PROGRESS (§98 Test 1)", () => {
  const history = [
    exposure([
      [8, 2],
      [8, 2],
    ]),
    exposure([
      [8, 2],
      [8, 3],
    ]),
  ];
  const result = evaluateExercise(history, STRENGTH_RULES);
  assert.equal(result.status, "READY_TO_PROGRESS");
});

test("nur eine gute Session -> TRAINING mit vorgemerkter Progression (§98 Test 2)", () => {
  const history = [
    exposure([
      [8, 2],
      [8, 2],
    ]),
  ];
  const result = evaluateExercise(history, STRENGTH_RULES);
  assert.equal(result.status, "TRAINING");
  assert.equal(result.progressionPending, true);
});

test("Gewicht zu schwer -> LOAD_REDUCTION_RECOMMENDED (§98 Test 3)", () => {
  const history = [
    exposure([
      [3, 0],
      [3, 0],
    ]),
  ];
  const result = evaluateExercise(history, STRENGTH_RULES);
  assert.equal(result.status, "LOAD_REDUCTION_RECOMMENDED");
});

test("schlechte Technik -> keine Progression (§98 Test 4)", () => {
  const history = [
    exposure([
      [8, 2, "failed"],
      [8, 2, "failed"],
    ]),
  ];
  const result = evaluateExercise(history, STRENGTH_RULES);
  assert.equal(result.status, "TRAINING");
  assert.equal(result.progressionPending, false);
});

test("Schmerz (Pain>=5) -> PAUSED_PAIN (§56/§98 Test 5)", () => {
  const history = [
    exposure([
      [8, 2, "good", "severe"],
      [8, 2, "good", "severe"],
    ]),
  ];
  const result = evaluateExercise(history, STRENGTH_RULES);
  assert.equal(result.status, "PAUSED_PAIN");
});

test("Pain=moderate (3-4) pausiert NICHT - nur Pain=severe (>=5) tut das (§56)", () => {
  const history = [
    exposure([
      [8, 2, "good", "moderate"],
      [8, 2, "good", "moderate"],
    ]),
  ];
  const result = evaluateExercise(history, STRENGTH_RULES);
  assert.notEqual(result.status, "PAUSED_PAIN");
});

test("isValidSet: nur Technique=good und Pain=none/mild zählen für Progressionsentscheidungen (§65)", () => {
  const history = [
    exposure([
      [8, 2, "good", "mild"],
      [8, 2, "good", "mild"],
    ]),
    exposure([
      [8, 2, "good", "mild"],
      [8, 3, "good", "mild"],
    ]),
  ];
  const result = evaluateExercise(history, STRENGTH_RULES);
  assert.equal(result.status, "READY_TO_PROGRESS");
});

test("isValidSet: Pain=moderate zählt NICHT für Progressionsentscheidungen (§65)", () => {
  const history = [
    exposure([
      [8, 2, "good", "moderate"],
      [8, 2, "good", "moderate"],
    ]),
    exposure([
      [8, 2, "good", "moderate"],
      [8, 3, "good", "moderate"],
    ]),
  ];
  const result = evaluateExercise(history, STRENGTH_RULES);
  assert.notEqual(result.status, "READY_TO_PROGRESS");
});

test("setNeedsLoadReduction: reps knapp unter der unteren Zielgrenze, aber RIR am Ziel -> Reduktion (ODER statt UND, §30 Bugfix)", () => {
  const rules = { lowerReps: 5, upperReps: 8, targetRir: 2 };
  assert.equal(setNeedsLoadReduction({ reps: 4, rir: 2 }, rules), true);
});

test("setNeedsLoadReduction: RIR unter Ziel, aber reps ueber der unteren Zielgrenze -> Reduktion (ODER statt UND, §30 Bugfix)", () => {
  const rules = { lowerReps: 5, upperReps: 8, targetRir: 2 };
  assert.equal(setNeedsLoadReduction({ reps: 6, rir: 0 }, rules), true);
});

test("setNeedsLoadReduction: beide Zielwerte erreicht -> keine Reduktion", () => {
  const rules = { lowerReps: 5, upperReps: 8, targetRir: 2 };
  assert.equal(setNeedsLoadReduction({ reps: 6, rir: 2 }, rules), false);
});

test("estimatedRepCapacity: Wiederholungen + RIR = geschätzte Maximalwiederholungen mit dieser Last (§30)", () => {
  assert.equal(estimatedRepCapacity({ reps: 17, rir: 1 }), 18);
  assert.equal(estimatedRepCapacity({ reps: 8, rir: 2 }), 10);
});

test("setNeedsLoadReduction: weit über dem Wdh-Bereich bis knapp an die Grenze (17 @ RIR1 bei 5-8 @2) -> keine Reduktion (§30)", () => {
  assert.equal(setNeedsLoadReduction({ reps: 17, rir: 1 }, STRENGTH_RULES), false);
  assert.equal(setNeedsLoadReduction({ reps: 20, rir: 0 }, STRENGTH_RULES), false);
});

test("setNeedsLoadReduction: RIR1 statt RIR2, aber Kapazität reicht für die Untergrenze am Ziel-RIR (6 @1 -> 5 @2) -> keine Reduktion (§30)", () => {
  assert.equal(setNeedsLoadReduction({ reps: 6, rir: 1 }, STRENGTH_RULES), false);
});

test("setNeedsLoadReduction: reps unter der Untergrenze, aber früh abgebrochen (4 @3 -> 5 @2 möglich) -> keine Reduktion (§30)", () => {
  assert.equal(setNeedsLoadReduction({ reps: 4, rir: 3 }, STRENGTH_RULES), false);
});

test("setNeedsLoadReduction: Untergrenze nur bis zum Versagen geschafft (5 @1 -> 4 @2) -> Reduktion (§30)", () => {
  assert.equal(setNeedsLoadReduction({ reps: 5, rir: 1 }, STRENGTH_RULES), true);
});

test("setQualifiesForProgression: Wdh über der Obergrenze gleichen fehlenden RIR aus (17 @1 bei 5-8 @2) (§28)", () => {
  assert.equal(setQualifiesForProgression({ reps: 17, rir: 1, technique: "good", pain: "none" }, STRENGTH_RULES), true);
  assert.equal(setQualifiesForProgression({ reps: 9, rir: 1, technique: "good", pain: "none" }, STRENGTH_RULES), true);
});

test("setQualifiesForProgression: Obergrenze muss tatsächlich erreicht sein, hoher RIR ersetzt keine Wiederholungen (6 @4) (§27/§28)", () => {
  assert.equal(setQualifiesForProgression({ reps: 6, rir: 4, technique: "good", pain: "none" }, STRENGTH_RULES), false);
  assert.equal(setQualifiesForProgression({ reps: 8, rir: 1, technique: "good", pain: "none" }, STRENGTH_RULES), false);
});

test("evaluateExercise: Bankdrücken-Export (38 kg 10@5/20@2, 40 kg 20@2/17@1 bei 5-8 @2) -> READY_TO_PROGRESS statt Reduktion (§28/§30)", () => {
  const history = [
    exposure([[10, 5], [20, 2]]),
    exposure([[20, 2], [17, 1]]),
  ];
  assert.equal(evaluateExercise(history, STRENGTH_RULES).status, "READY_TO_PROGRESS");
});

test("evaluateExercise: reps knapp unter lowerReps bei zielgerechtem RIR loest jetzt LOAD_REDUCTION_RECOMMENDED aus (§30 Bugfix)", () => {
  const history = [exposure([[4, 2], [4, 2]])];
  const result = evaluateExercise(history, STRENGTH_RULES);
  assert.equal(result.status, "LOAD_REDUCTION_RECOMMENDED");
});

test("historyNeedsLoadReductionForTechnique: zwei aufeinanderfolgende Expositionen mit je >=1 failed-Satz -> true (§30, Trigger 'Technik bricht wiederholt zusammen')", () => {
  const history = [
    exposure([[8, 2, "failed"], [8, 2]]),
    exposure([[8, 2, "failed"], [8, 2]]),
  ];
  assert.equal(historyNeedsLoadReductionForTechnique(history), true);
});

test("historyNeedsLoadReductionForTechnique: nur eine Exposition mit failed-Satz -> false", () => {
  const history = [exposure([[8, 2, "failed"], [8, 2]])];
  assert.equal(historyNeedsLoadReductionForTechnique(history), false);
});

test("historyNeedsLoadReductionForTechnique: moderate (statt failed) loest den Trigger NICHT aus (§30)", () => {
  const history = [
    exposure([[8, 2, "moderate"], [8, 2]]),
    exposure([[8, 2, "moderate"], [8, 2]]),
  ];
  assert.equal(historyNeedsLoadReductionForTechnique(history), false);
});

test("historyNeedsLoadReductionForTechnique: laeuft auf rohen, ungefilterten sets - isValidSet wuerde failed-Saetze bereits rausfiltern (§30/§65)", () => {
  const history = [
    exposure([[8, 2, "failed"], [8, 2]]),
    exposure([[8, 2, "failed"], [8, 2]]),
  ];
  assert.equal(history[0].sets.some((set) => !isValidSet(set)), true);
  assert.equal(historyNeedsLoadReductionForTechnique(history), true);
});

test("evaluateExercise: zwei aufeinanderfolgende Expositionen mit je >=1 failed-Satz loesen LOAD_REDUCTION_RECOMMENDED aus, auch bei ansonsten zielgerechten reps/rir (§30)", () => {
  const history = [
    exposure([[8, 2, "failed"], [8, 2]]),
    exposure([[8, 2, "failed"], [8, 2]]),
  ];
  const result = evaluateExercise(history, STRENGTH_RULES);
  assert.equal(result.status, "LOAD_REDUCTION_RECOMMENDED");
});

function ladderExercise() {
  return {
    variations: [
      { id: "regression", difficulty_rank: 1 },
      { id: "base", difficulty_rank: 2 },
      { id: "progression_1", difficulty_rank: 3 },
      { id: "progression_2", difficulty_rank: 4 },
      { id: "progression_3", difficulty_rank: 5 },
    ],
  };
}

test("chooseNextDifficultyVariation: steigt pro Rang eine Stufe auf (§63/§78)", () => {
  const exercise = ladderExercise();
  assert.equal(chooseNextDifficultyVariation(exercise, "regression").id, "base");
  assert.equal(chooseNextDifficultyVariation(exercise, "base").id, "progression_1");
  assert.equal(chooseNextDifficultyVariation(exercise, "progression_1").id, "progression_2");
  assert.equal(chooseNextDifficultyVariation(exercise, "progression_2").id, "progression_3");
});

test("chooseNextDifficultyVariation: an der hoechsten Stufe (rank 5) -> null statt stillem No-Op (§63/§78)", () => {
  const exercise = ladderExercise();
  assert.equal(chooseNextDifficultyVariation(exercise, "progression_3"), null);
});

test("chooseNextDifficultyVariation: Ordering folgt difficulty_rank, nicht Array-Reihenfolge (§63/§78)", () => {
  const exercise = {
    variations: [
      { id: "progression_3", difficulty_rank: 5 },
      { id: "regression", difficulty_rank: 1 },
      { id: "base", difficulty_rank: 2 },
    ],
  };
  assert.equal(chooseNextDifficultyVariation(exercise, "regression").id, "base");
});

function singleVariationExercise() {
  return { variations: [{ id: "standard", difficulty_rank: 1 }] };
}

test("resolveCurrentVariation: nur eine Variante -> diese, unabhängig von Logs (§31)", () => {
  const exercise = singleVariationExercise();
  assert.equal(resolveCurrentVariation(exercise, []).id, "standard");
});

test("resolveCurrentVariation: keine Logs -> Rang 2 (Basis-Sprosse der Leiter) (§31)", () => {
  const exercise = ladderExercise();
  assert.equal(resolveCurrentVariation(exercise, []).id, "base");
});

test("resolveCurrentVariation: mit Logs -> die zuletzt trainierte Variante (§31)", () => {
  const exercise = ladderExercise();
  const setLogs = [
    { variation_id: "regression", timestamp: "2026-01-01T00:00:00.000Z" },
    { variation_id: "progression_1", timestamp: "2026-01-03T00:00:00.000Z" },
    { variation_id: "base", timestamp: "2026-01-02T00:00:00.000Z" },
  ];
  assert.equal(resolveCurrentVariation(exercise, setLogs).id, "progression_1");
});

test("progressionPercent: READY_TO_PROGRESS -> 100%, progressionPending -> 50%, sonst 0% (§28, Batch 9)", () => {
  assert.equal(progressionPercent({ status: "READY_TO_PROGRESS", progressionPending: false }), 100);
  assert.equal(progressionPercent({ status: "TRAINING", progressionPending: true }), 50);
  assert.equal(progressionPercent({ status: "TRAINING", progressionPending: false }), 0);
  assert.equal(progressionPercent({ status: "LOAD_REDUCTION_RECOMMENDED", progressionPending: false }), 0);
});
