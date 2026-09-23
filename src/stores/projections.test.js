import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { setActivePinia, createPinia } from "pinia";
import { useProjectionsStore } from "./projections.js";
import { useProfileStore } from "./profile.js";
import { useTrainingLogStore } from "./trainingLog.js";
import { useGoalsStore } from "./goals.js";
import { toLocalDateString } from "../domain/date.js";
import { put } from "../db/index.js";

// README §107 (12-Wochen-Prognose + 26-Wochen-Szenario), §106 (Zielmodell), §58 (Adherence).
// Store-Tests: die reinen Bewertungsregeln selbst sind in domain/forecast.test.js/goals.test.js/
// scenario.test.js abgedeckt - hier geht es um Verdrahtung (Memo-Key, "Heute"-Chip, leere Daten).

const DAY_MS = 24 * 60 * 60 * 1000;
const FIXED_NOW = new Date(2026, 5, 15);

function buildFallingMassMeasurements(now, weeklyRateKg, baseKg = 80, days = 40) {
  const dailyRate = weeklyRateKg / 7;
  const measurements = [];
  for (let i = 0; i <= days; i++) {
    const t = now.getTime() - (days - i) * DAY_MS;
    measurements.push({ date: toLocalDateString(new Date(t)), body_mass_kg: baseKg - dailyRate * i });
  }
  return measurements;
}

test("projections-Store: leere Daten -> byExercise {}, bodyMass NOT_ENOUGH_DATA, todayChip null, Szenario SUPPRESSED (§107)", async () => {
  setActivePinia(createPinia());
  const store = useProjectionsStore();

  await store.recompute({ now: FIXED_NOW });

  assert.deepEqual(store.byExercise, {});
  assert.equal(store.bodyMass.status, "NOT_ENOUGH_DATA");
  assert.equal(store.todayChip, null);
  assert.equal(store.scenario.status, "SUPPRESSED");
  assert.ok(store.computedKey);
});

test("projections-Store: Memo-Key verhindert Neuberechnung ohne Datenänderung", async () => {
  setActivePinia(createPinia());
  const store = useProjectionsStore();

  await store.recompute({ now: FIXED_NOW });
  const keyAfterFirst = store.computedKey;
  const scenarioRefAfterFirst = store.scenario;
  const byExerciseRefAfterFirst = store.byExercise;

  await store.recompute({ now: FIXED_NOW });

  assert.equal(store.computedKey, keyAfterFirst);
  // Objektidentität (nicht nur inhaltliche Gleichheit) beweist, dass kein zweiter Durchlauf
  // stattgefunden hat - ein echter Rebuild würde neue Objekte erzeugen.
  assert.equal(store.scenario, scenarioRefAfterFirst);
  assert.equal(store.byExercise, byExerciseRefAfterFirst);
});

test("projections-Store: Memo-Key erkennt eine Datenänderung (neue Messung löst Neuberechnung aus)", async () => {
  setActivePinia(createPinia());
  const store = useProjectionsStore();
  const trainingLog = useTrainingLogStore();

  await store.recompute({ now: FIXED_NOW });
  const scenarioRefAfterFirst = store.scenario;

  await trainingLog.saveBodyMeasurement({ date: toLocalDateString(FIXED_NOW), body_mass_kg: 82 });
  await store.recompute({ now: FIXED_NOW });

  assert.notEqual(store.scenario, scenarioRefAfterFirst);
});

test("projections-Store: todayChip.headline bevorzugt BEHIND vor ON_TRACK (§107/§106)", async () => {
  setActivePinia(createPinia());
  const profileStore = useProfileStore();
  const trainingLog = useTrainingLogStore();
  const goalsStore = useGoalsStore();

  await profileStore.save({
    sex_for_reference_data: "male",
    height_cm: 180,
    age: 30,
    training_experience: "returning",
  });

  // Anders als die übrigen Tests hier: `stores/athlete.js`s `profile`-Getter rechnet IMMER mit dem
  // echten `new Date()` (bewusst so, siehe Kommentar dort - das Modell wird nie persistiert), nicht
  // mit dem `now`, das `recompute()` übergeben bekommt. `athlete.body.mass7dAvgKg` (die Quelle für
  // `current` bei body_mass-Zielen) wäre mit einem beliebigen fixen `FIXED_NOW` in der Vergangenheit
  // deshalb immer null (kein Messpunkt in den letzten 7 echten Tagen) - dieser Test braucht daher
  // echte, auf "jetzt" bezogene Messdaten.
  const NOW = new Date();
  const measurements = buildFallingMassMeasurements(NOW, 0.45);
  for (const m of measurements) {
    await trainingLog.saveBodyMeasurement(m);
  }

  // Grobe Schätzung des aktuellen 7-Tage-Mittels (letzter Messpunkt der fallenden Reihe) - reicht
  // als start_value/Zielabstand, exakte Präzision ist für diesen Test irrelevant.
  const approxCurrent = measurements.at(-1).body_mass_kg;

  await goalsStore.add(
    { type: "body_mass", target_value: approxCurrent - 3 },
    { current: approxCurrent },
  );
  await goalsStore.add(
    { type: "body_mass", target_value: approxCurrent + 5 },
    { current: approxCurrent },
  );

  const store = useProjectionsStore();
  await store.recompute({ now: NOW });

  assert.equal(store.goals.length, 2);
  assert.equal(store.todayChip.total, 2);
  assert.equal(store.todayChip.behind, 1);
  assert.equal(store.todayChip.onTrack, 1);
  assert.equal(store.todayChip.headline.status, "BEHIND");
});

// Fix Review Runde 1, kritisch: vorher wurden goals/athlete nur geladen, wenn `trainingLog.loaded`
// noch false war - in der echten App hat aber praktisch jede View trainingLog bereits vorher
// geladen (z. B. beim App-Start), wodurch goals/profile/equipment hier NIE geladen worden wären.
test("projections-Store: recompute() lädt Ziele auch, wenn trainingLog bereits vorher (z. B. durch eine andere View) geladen wurde", async () => {
  setActivePinia(createPinia());
  const trainingLog = useTrainingLogStore();

  // Simuliert eine App, in der trainingLog bereits durch eine andere View geladen wurde, BEVOR der
  // projections-Store zum ersten Mal recompute() aufruft.
  await trainingLog.load();
  assert.equal(trainingLog.loaded, true);

  // Ziel direkt über IndexedDB anlegen (nicht über goalsStore.add()) - simuliert ein Ziel, das schon
  // vor dieser Store-Instanz persistiert wurde und nur über load() ins Memory kommt.
  await put("goals", {
    id: "goal-preexisting",
    type: "body_mass",
    target_value: 80,
    target_date: null,
    exercise_id: null,
    variation_id: null,
    start_value: 85,
    start_date: "2026-01-01",
    created_at: "2026-01-01T00:00:00.000Z",
    achieved_at: null,
    archived_at: null,
  });

  const store = useProjectionsStore();
  await store.recompute({ now: FIXED_NOW });

  // Der `goals`-Objectstore lebt für die gesamte Testdatei (dbPromise ist modulweit gecacht,
  // db/index.js) - andere Tests in dieser Datei legen ebenfalls Ziele an, daher gezielt nach der ID
  // dieses Tests filtern statt die Gesamtlänge zu prüfen (analog goals.test.js).
  assert.ok(
    store.goals.some((g) => g.goal.id === "goal-preexisting"),
    "goalsStore.load() muss trotz bereits geladenem trainingLog aufgerufen werden",
  );
});

// Fix Review Runde 1, wichtig: der Memo-Key deckte vorher nur id/target_value/achieved_at/
// archived_at ab - eine reine target_date-Änderung (die evaluateGoal's weeksRemaining/AHEAD-ON_TRACK-
// BEHIND-Einordnung direkt beeinflusst) blieb unbemerkt.
test("projections-Store: Memo-Key erkennt eine Änderung an target_date", async () => {
  setActivePinia(createPinia());
  const goalsStore = useGoalsStore();
  const { goal } = await goalsStore.add({ type: "body_mass", target_value: 80 }, { current: 85 });

  const store = useProjectionsStore();
  await store.recompute({ now: FIXED_NOW });
  const keyBefore = store.computedKey;
  assert.ok(keyBefore);

  await goalsStore.update({ ...goal, target_date: "2027-01-01" });
  await store.recompute({ now: FIXED_NOW });

  assert.notEqual(store.computedKey, keyBefore);
});
