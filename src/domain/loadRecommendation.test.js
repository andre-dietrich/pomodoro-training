import { test } from "node:test";
import assert from "node:assert/strict";
import { getRecommendedLoad, groupSetLogsIntoExposures, resolveStartingLoadKg } from "./loadRecommendation.js";

const EQUIPMENT = { minimum_kg_each: 2, maximum_kg_each: 30, increment_kg: 1 };
const STRENGTH_TARGET = { lowerReps: 5, upperReps: 8, targetRir: 2 };

function exposure(sessionId, sets) {
  return sets.map(([reps, rir], i) => ({
    session_id: sessionId,
    reps,
    rir,
    technique_score: "good",
    pain_score: "none",
    timestamp: `2026-08-${10 + sets.length - i}T10:00:00Z`,
  }));
}

test("groupSetLogsIntoExposures: gruppiert SetLogs nach Session und bildet technique_score/pain_score auf technique/pain ab", () => {
  const logs = [
    { session_id: "s1", reps: 8, rir: 2, technique_score: "good", pain_score: "none", timestamp: "2026-08-10T10:00:00Z" },
    { session_id: "s1", reps: 8, rir: 2, technique_score: "good", pain_score: "none", timestamp: "2026-08-10T10:05:00Z" },
    { session_id: "s2", reps: 7, rir: 1, technique_score: "good", pain_score: "none", timestamp: "2026-08-12T10:00:00Z" },
  ];
  const exposures = groupSetLogsIntoExposures(logs);
  assert.equal(exposures.length, 2);
  assert.deepEqual(exposures[0].sets, [
    { reps: 8, rir: 2, technique: "good", pain: "none" },
    { reps: 8, rir: 2, technique: "good", pain: "none" },
  ]);
  assert.equal(exposures[1].sets[0].reps, 7);
});

test("groupSetLogsIntoExposures: sortiert Expositionen chronologisch aufsteigend", () => {
  const logs = [
    { session_id: "later", reps: 1, rir: 1, technique_score: "good", pain_score: "none", timestamp: "2026-08-20T10:00:00Z" },
    { session_id: "earlier", reps: 1, rir: 1, technique_score: "good", pain_score: "none", timestamp: "2026-08-10T10:00:00Z" },
  ];
  const exposures = groupSetLogsIntoExposures(logs);
  assert.equal(exposures[0].sessionId, "earlier");
  assert.equal(exposures[1].sessionId, "later");
});

test("getRecommendedLoad: READY_TO_PROGRESS bei Oberkörper erhöht die Last und rundet auf Hantelstufe (§29)", () => {
  const logs = [
    ...exposure("s1", [[8, 2], [8, 2]]),
    ...exposure("s2", [[8, 2], [8, 3]]),
  ];
  const result = getRecommendedLoad({
    setLogs: logs,
    currentLoadKg: 20,
    movementPattern: "horizontal_push",
    targetRules: STRENGTH_TARGET,
    equipment: EQUIPMENT,
  });
  assert.equal(result.status, "READY_TO_PROGRESS");
  // 20 * 1.0375 = 20.75 -> rundet auf 21
  assert.equal(result.loadKg, 21);
});

test("getRecommendedLoad: READY_TO_PROGRESS bei Unterkörper erhöht die Last stärker (§29)", () => {
  const logs = [
    ...exposure("s1", [[8, 2], [8, 2]]),
    ...exposure("s2", [[8, 2], [8, 3]]),
  ];
  const result = getRecommendedLoad({
    setLogs: logs,
    currentLoadKg: 20,
    movementPattern: "knee_dominant",
    targetRules: STRENGTH_TARGET,
    equipment: EQUIPMENT,
  });
  // 20 * 1.075 = 21.5 -> rundet auf 22 (kaufmännisch) oder 21 -> prüfen wir über roundToEquipmentStep(21.5)=22
  assert.equal(result.status, "READY_TO_PROGRESS");
  assert.equal(result.loadKg, 22);
});

test("getRecommendedLoad: LOAD_REDUCTION_RECOMMENDED reduziert die Last um 5-10% (§30)", () => {
  const logs = exposure("s1", [[3, 0], [3, 0]]);
  const result = getRecommendedLoad({
    setLogs: logs,
    currentLoadKg: 20,
    movementPattern: "horizontal_push",
    targetRules: STRENGTH_TARGET,
    equipment: EQUIPMENT,
  });
  assert.equal(result.status, "LOAD_REDUCTION_RECOMMENDED");
  // 20 * 0.925 = 18.5 -> muss strikt unter 20 liegen (§29/§30 Bugfix), direction "down" rundet ab -> 18
  assert.equal(result.loadKg, 18);
});

test("getRecommendedLoad: READY_TO_PROGRESS aendert die Last garantiert, auch wenn nearest-Rundung auf dem aktuellen Schritt landen wuerde (§29 Bugfix)", () => {
  const equipment = { minimum_kg_each: 2, maximum_kg_each: 30, increment_kg: 2 };
  const logs = [
    ...exposure("s1", [[8, 2], [8, 2]]),
    ...exposure("s2", [[8, 2], [8, 3]]),
  ];
  const result = getRecommendedLoad({
    setLogs: logs,
    currentLoadKg: 20,
    movementPattern: "horizontal_push",
    targetRules: STRENGTH_TARGET,
    equipment,
  });
  assert.equal(result.status, "READY_TO_PROGRESS");
  // 20 * 1.0375 = 20.75 -> Math.round(20.75/2)*2 = 20 (Bug), muss stattdessen > 20 sein
  assert.equal(result.loadKg, 22);
  assert.ok(result.loadKg > 20);
});

test("getRecommendedLoad: TRAINING behält die aktuelle Last bei", () => {
  const logs = exposure("s1", [[8, 2], [8, 2]]);
  const result = getRecommendedLoad({
    setLogs: logs,
    currentLoadKg: 20,
    movementPattern: "horizontal_push",
    targetRules: STRENGTH_TARGET,
    equipment: EQUIPMENT,
  });
  assert.equal(result.status, "TRAINING");
  assert.equal(result.loadKg, 20);
});

test("resolveStartingLoadKg: gibt lastLoadKg zurück, wenn vorhanden (§17)", () => {
  assert.equal(resolveStartingLoadKg(12.5, "load", EQUIPMENT), 12.5);
});

test("resolveStartingLoadKg: fällt ohne lastLoadKg bei progression_type 'load' auf equipment.minimum_kg_each zurück (§17)", () => {
  assert.equal(resolveStartingLoadKg(null, "load", EQUIPMENT), EQUIPMENT.minimum_kg_each);
});

test("resolveStartingLoadKg: fällt ohne lastLoadKg bei anderem progression_type auf 0 zurück (§17)", () => {
  assert.equal(resolveStartingLoadKg(null, "reps", EQUIPMENT), 0);
});
