import { test } from "node:test";
import assert from "node:assert/strict";
import {
  STRENGTH_LEVELS,
  ageFactor,
  classifyRelativeStrength,
  classifyBodyweightReps,
  nextLevelThreshold,
  nextBodyweightRepsThreshold,
} from "./strengthLevel.js";

test("STRENGTH_LEVELS: exakt vier Stufen in aufsteigender Reihenfolge", () => {
  assert.deepEqual(STRENGTH_LEVELS, ["untrained", "novice", "intermediate", "advanced"]);
});

test("classifyRelativeStrength: Mann Bankdrücken 0,8x Körpergewicht -> intermediate (§103)", () => {
  const level = classifyRelativeStrength({
    pattern: "horizontal_push",
    relativeStrength: 0.8,
    sex: "male",
    age: null,
  });
  assert.equal(level, "intermediate");
});

test("classifyRelativeStrength: Frau Bankdrücken 0,3x Körpergewicht -> novice (§103)", () => {
  const level = classifyRelativeStrength({
    pattern: "horizontal_push",
    relativeStrength: 0.3,
    sex: "female",
    age: null,
  });
  assert.equal(level, "novice");
});

test("classifyRelativeStrength: Mann Bankdrücken 0,2x Körpergewicht -> untrained (§103)", () => {
  const level = classifyRelativeStrength({
    pattern: "horizontal_push",
    relativeStrength: 0.2,
    sex: "male",
    age: null,
  });
  assert.equal(level, "untrained");
});

test("classifyRelativeStrength: sex unspecified/fehlend nutzt Mittel aus m/w-Schwellen (§103)", () => {
  // horizontal_push novice: m 0,45 / w 0,27 -> Mittel 0,36
  const unspecified = classifyRelativeStrength({
    pattern: "horizontal_push",
    relativeStrength: 0.36,
    sex: "unspecified",
    age: null,
  });
  const missing = classifyRelativeStrength({
    pattern: "horizontal_push",
    relativeStrength: 0.36,
  });
  assert.equal(unspecified, "novice");
  assert.equal(missing, "novice");
});

test("classifyRelativeStrength: unbekanntes Bewegungsmuster -> null", () => {
  const level = classifyRelativeStrength({
    pattern: "core",
    relativeStrength: 1,
    sex: "male",
    age: null,
  });
  assert.equal(level, null);
});

test("ageFactor: 55 Jahre -> Faktor 0,925", () => {
  assert.ok(Math.abs(ageFactor(55) - 0.925) < 1e-9, `got ${ageFactor(55)}`);
});

test("ageFactor: kein Alter -> Faktor 1", () => {
  assert.equal(ageFactor(null), 1);
  assert.equal(ageFactor(undefined), 1);
});

test("ageFactor: unter 40 Jahren -> kein Abschlag (Faktor 1)", () => {
  assert.equal(ageFactor(25), 1);
});

test("classifyRelativeStrength: Mann 55 Jahre, 0,75x Körpergewicht -> intermediate (Schwelle 0,80*0,925=0,74) (§103)", () => {
  const level = classifyRelativeStrength({
    pattern: "horizontal_push",
    relativeStrength: 0.75,
    sex: "male",
    age: 55,
  });
  assert.equal(level, "intermediate");
});

test("classifyBodyweightReps: 7 Liegestütze -> untrained (§13)", () => {
  const level = classifyBodyweightReps({
    exerciseId: "push_up",
    variationRank: 2,
    maxReps: 7,
    sex: "male",
    age: null,
  });
  assert.equal(level, "untrained");
});

test("classifyBodyweightReps: 16 Liegestütze Mann -> intermediate (§13)", () => {
  const level = classifyBodyweightReps({
    exerciseId: "push_up",
    variationRank: 2,
    maxReps: 16,
    sex: "male",
    age: null,
  });
  assert.equal(level, "intermediate");
});

test("classifyBodyweightReps: 2 Klimmzüge -> untrained (§14)", () => {
  const level = classifyBodyweightReps({
    exerciseId: "pull_up",
    variationRank: 4,
    maxReps: 2,
    sex: "male",
    age: null,
  });
  assert.equal(level, "untrained");
});

test("classifyBodyweightReps: 11 Klimmzüge Mann (Standardvariante pronated) -> intermediate (§14)", () => {
  const level = classifyBodyweightReps({
    exerciseId: "pull_up",
    variationRank: 4,
    maxReps: 11,
    sex: "male",
    age: null,
  });
  assert.equal(level, "intermediate");
});

test("classifyBodyweightReps: assistierte Klimmzug-Variante (Rang 2) mit 12 Wdh wird auf novice gedeckelt", () => {
  const level = classifyBodyweightReps({
    exerciseId: "pull_up",
    variationRank: 2,
    maxReps: 12,
    sex: "male",
    age: null,
  });
  assert.equal(level, "novice");
});

test("classifyBodyweightReps: gedeckelte Variante bleibt untrained, wenn schon darunter", () => {
  const level = classifyBodyweightReps({
    exerciseId: "pull_up",
    variationRank: 1,
    maxReps: 1,
    sex: "male",
    age: null,
  });
  assert.equal(level, "untrained");
});

test("classifyBodyweightReps: unbekannte Übung -> null", () => {
  const level = classifyBodyweightReps({
    exerciseId: "core",
    variationRank: 1,
    maxReps: 20,
    sex: "male",
    age: null,
  });
  assert.equal(level, null);
});

test("nextLevelThreshold: intermediate -> advanced-Schwelle", () => {
  const result = nextLevelThreshold({
    pattern: "horizontal_push",
    level: "intermediate",
    sex: "male",
    age: null,
  });
  assert.deepEqual(result, { level: "advanced", relativeStrength: 1.1 });
});

test("nextLevelThreshold: advanced hat keine höhere Stufe -> null", () => {
  const result = nextLevelThreshold({
    pattern: "horizontal_push",
    level: "advanced",
    sex: "male",
    age: null,
  });
  assert.equal(result, null);
});

test("nextLevelThreshold: unbekanntes Bewegungsmuster -> null", () => {
  const result = nextLevelThreshold({
    pattern: "core",
    level: "novice",
    sex: "male",
    age: null,
  });
  assert.equal(result, null);
});

test("nextBodyweightRepsThreshold: untrained -> novice-Schwelle Klimmzug Mann (§103)", () => {
  const result = nextBodyweightRepsThreshold({
    exerciseId: "pull_up",
    level: "untrained",
    sex: "male",
    age: null,
  });
  assert.deepEqual(result, { level: "novice", reps: 3 });
});

test("nextBodyweightRepsThreshold: rundet die alters-skalierte Schwelle auf (§103)", () => {
  // push_up novice Frau 5 * ageFactor(55) 0,925 = 4,625 -> aufgerundet 5.
  const result = nextBodyweightRepsThreshold({
    exerciseId: "push_up",
    level: "untrained",
    sex: "female",
    age: 55,
  });
  assert.deepEqual(result, { level: "novice", reps: 5 });
});

test("nextBodyweightRepsThreshold: advanced hat keine höhere Stufe -> null", () => {
  const result = nextBodyweightRepsThreshold({
    exerciseId: "pull_up",
    level: "advanced",
    sex: "male",
    age: null,
  });
  assert.equal(result, null);
});

test("nextBodyweightRepsThreshold: unbekannte Übung -> null", () => {
  const result = nextBodyweightRepsThreshold({
    exerciseId: "goblet_squat",
    level: "novice",
    sex: "male",
    age: null,
  });
  assert.equal(result, null);
});
