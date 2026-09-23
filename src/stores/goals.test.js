import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { reactive } from "vue";
import { setActivePinia, createPinia } from "pinia";
import { useGoalsStore } from "./goals.js";
import { PRIORS } from "../domain/forecast.js";
import { get } from "../db/index.js";

// README §106 Zielmodell: reine CRUD-Roundtrip-Tests (Bewertung/Plausibilität selbst sind in
// domain/goals.test.js abgedeckt) - analog zum Store-Test-Pattern in favorites.test.js.

test("goals-Store: add() setzt id/start_value/start_date/created_at und liefert Ziel + Plausibilität", async () => {
  setActivePinia(createPinia());
  const goals = useGoalsStore();

  const { goal, plausibility } = await goals.add(
    { type: "body_mass", target_value: 77, target_date: "2026-12-31" },
    { current: 80, priors: PRIORS.bodyMass },
  );

  assert.ok(goal.id, "id muss vergeben sein");
  assert.equal(goal.type, "body_mass");
  assert.equal(goal.target_value, 77);
  assert.equal(goal.target_date, "2026-12-31");
  assert.equal(goal.start_value, 80);
  assert.equal(goal.direction, "down", "§106: Richtung wird beim Anlegen explizit gespeichert");
  assert.ok(goal.start_date, "start_date muss gesetzt sein");
  assert.ok(goal.created_at, "created_at muss gesetzt sein");
  assert.equal(goal.achieved_at, null);
  assert.equal(goal.archived_at, null);
  assert.equal(goals.items.length, 1);
  assert.deepEqual(goals.items[0], goal);

  assert.ok(["OK", "AMBITIOUS", "IMPLAUSIBLE", "UNSAFE"].includes(plausibility.level));

  const stored = await get("goals", goal.id);
  assert.deepEqual(stored, goal);
});

test("goals-Store: load() liest gespeicherte Ziele aus einer neuen Store-Instanz", async () => {
  setActivePinia(createPinia());
  const { goal } = await useGoalsStore().add(
    { type: "exercise_e1rm", exercise_id: "dumbbell_bench_press", target_value: 60 },
    { current: 50, priors: PRIORS.novice },
  );

  setActivePinia(createPinia());
  const reloaded = useGoalsStore();
  await reloaded.load();

  // Der `goals`-Objectstore lebt für die gesamte Testdatei (dbPromise ist modulweit gecacht,
  // db/index.js) - andere Tests in dieser Datei legen ebenfalls Ziele an, daher gezielt nach der
  // ID dieses Tests filtern statt die Gesamtlänge zu prüfen (analog trainingLog.test.js).
  const reloadedGoal = reloaded.items.find((g) => g.id === goal.id);
  assert.deepEqual(reloadedGoal, goal);
});

test("goals-Store: archive() setzt archived_at und persistiert es", async () => {
  setActivePinia(createPinia());
  const goals = useGoalsStore();
  const { goal } = await goals.add({ type: "exercise_reps", exercise_id: "pull_up", variation_id: "pronated", target_value: 10 }, { current: 5, priors: PRIORS.novice });

  await goals.archive(goal.id);

  assert.ok(goals.items[0].archived_at, "archived_at muss gesetzt sein");
  const stored = await get("goals", goal.id);
  assert.ok(stored.archived_at);
  assert.equal(stored.achieved_at, null);
});

test("goals-Store: markAchieved() setzt achieved_at (mit explizitem Zeitstempel) und persistiert es", async () => {
  setActivePinia(createPinia());
  const goals = useGoalsStore();
  const { goal } = await goals.add({ type: "relative_strength", exercise_id: "dumbbell_bench_press", target_value: 1.0 }, { current: 0.7, priors: PRIORS.novice });

  const achievedAt = "2026-07-01T00:00:00.000Z";
  await goals.markAchieved(goal.id, achievedAt);

  assert.equal(goals.items[0].achieved_at, achievedAt);
  const stored = await get("goals", goal.id);
  assert.equal(stored.achieved_at, achievedAt);
});

test("goals-Store: add() ohne current legt das Ziel trotzdem an (start_value null, Plausibilität UNKNOWN) (Review-Ruling Runde 1 Punkt 3)", async () => {
  setActivePinia(createPinia());
  const goals = useGoalsStore();

  const { goal, plausibility } = await goals.add(
    { type: "exercise_e1rm", exercise_id: "dumbbell_bench_press", target_value: 60 },
    { current: null, priors: PRIORS.novice },
  );

  assert.equal(goal.start_value, null);
  assert.deepEqual(plausibility, { level: "UNKNOWN", requiredRatePerWeek: null, maxPlausibleRatePerWeek: null, earliestPlausibleDate: null });

  const stored = await get("goals", goal.id);
  assert.equal(stored.start_value, null);
});

test("goals-Store: update() mit einem reaktiven Vue-Objekt wirft keinen DataCloneError (put() entfernt Reaktivität)", async () => {
  setActivePinia(createPinia());
  const goals = useGoalsStore();
  const { goal } = await goals.add({ type: "body_mass", target_value: 77 }, { current: 80, priors: PRIORS.bodyMass });

  const reactiveGoal = reactive({ ...goal, target_value: 76 });
  await goals.update(reactiveGoal);

  const stored = await get("goals", goal.id);
  assert.equal(stored.target_value, 76);
});
