import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { setActivePinia, createPinia } from "pinia";
import { useProfileStore } from "./profile.js";
import { useTrainingLogStore } from "./trainingLog.js";
import { getAll } from "../db/index.js";
import { toLocalDateString } from "../domain/date.js";

test("Profil-Store: laden ohne Daten, speichern, dann persistent über Reload verfügbar", async () => {
  setActivePinia(createPinia());
  const store = useProfileStore();

  await store.load();
  assert.equal(store.data, null);
  assert.equal(store.isComplete, false);

  const profile = {
    age: 30,
    body_mass_kg: 80,
    height_cm: 180,
    training_experience: "beginner",
    primary_goal: "mixed",
    available_days_per_week: 5,
    preferred_micro_sessions_per_day: 6,
  };
  await store.save(profile);
  assert.equal(store.isComplete, true);

  // Neue Pinia-Instanz simuliert einen App-Reload -> Daten müssen aus IndexedDB kommen, nicht aus State
  setActivePinia(createPinia());
  const reloadedStore = useProfileStore();
  await reloadedStore.load();
  assert.deepEqual(reloadedStore.data, { ...profile, id: "profile" });
});

// README §70 Gewichtsmessung: Körpergewicht wird für die Trenddarstellung zusätzlich als
// eigenständige bodyMeasurement-Zeitreihe geführt, nicht nur als Profil-Momentaufnahme.
// README §103 Athletenmodell (noch nicht geschrieben, Zitat gemäß Plan): jede Profiländerung
// wird revisionssicher in profileHistory protokolliert (from/to je Feld).
test("Profil-Store: update(body_mass_kg) schreibt Profil, bodyMeasurement und profileHistory (§70, §103)", async () => {
  setActivePinia(createPinia());
  const store = useProfileStore();
  const trainingLog = useTrainingLogStore();
  await trainingLog.load();

  await store.save({
    age: 30,
    body_mass_kg: 78,
    height_cm: 180,
    training_experience: "beginner",
    primary_goal: "mixed",
    available_days_per_week: 5,
    preferred_micro_sessions_per_day: 6,
  });

  const now = new Date("2026-09-23T10:00:00.000Z");
  await store.update({ body_mass_kg: 80 }, now);

  assert.equal(store.data.body_mass_kg, 80);

  const today = toLocalDateString(now);
  const measurement = trainingLog.bodyMeasurements.find((m) => m.date === today);
  assert.ok(measurement, "bodyMeasurement für heute fehlt");
  assert.equal(measurement.body_mass_kg, 80);

  const historyRecords = await getAll("profileHistory");
  assert.equal(historyRecords.length, 1);
  assert.deepEqual(historyRecords[0].changes.body_mass_kg, { from: 78, to: 80 });
  assert.equal(historyRecords[0].changed_at, now.toISOString());
});

// README §6 Nutzerprofil: Alter ist Pflichtangabe; §103 (noch nicht geschrieben, Zitat gemäß
// Plan) verlangt, dass jede Altersänderung mit dem Erhebungsdatum (age_recorded_at) protokolliert
// wird, damit spätere Auswertungen wissen, wie aktuell der Wert ist.
test("Profil-Store: update(age) setzt age_recorded_at auf das lokale Datum von now (§6, §103)", async () => {
  setActivePinia(createPinia());
  const store = useProfileStore();

  await store.save({
    age: 40,
    body_mass_kg: 78,
    height_cm: 180,
    training_experience: "beginner",
    primary_goal: "mixed",
    available_days_per_week: 5,
    preferred_micro_sessions_per_day: 6,
  });

  const now = new Date("2026-09-23T10:00:00.000Z");
  await store.update({ age: 41 }, now);

  assert.equal(store.data.age, 41);
  assert.equal(store.data.age_recorded_at, toLocalDateString(now));
});

// README §103 (noch nicht geschrieben, Zitat gemäß Plan): update() ohne tatsächliche Änderungen
// darf weder das Profil noch profileHistory anfassen - sonst würde jeder No-Op-Aufruf eine
// bedeutungslose History-Zeile erzeugen.
test("Profil-Store: update({}) bzw. update() ohne echte Änderung ist ein No-Op (§103)", async () => {
  setActivePinia(createPinia());
  const store = useProfileStore();

  const profile = {
    age: 30,
    body_mass_kg: 78,
    height_cm: 180,
    training_experience: "beginner",
    primary_goal: "mixed",
    available_days_per_week: 5,
    preferred_micro_sessions_per_day: 6,
  };
  await store.save(profile);
  // fake-indexeddb ist über die ganze Testdatei hinweg dieselbe DB (kein Reset zwischen Tests,
  // siehe trainingLog.test.js) - deshalb Anzahl vorher/nachher vergleichen statt Leerheit
  // anzunehmen.
  const historyCountBefore = (await getAll("profileHistory")).length;

  await store.update({});
  assert.deepEqual(store.data, { ...profile, id: "profile" });
  assert.equal((await getAll("profileHistory")).length, historyCountBefore);

  // Gleicher Wert wie vorhanden -> kein Diff, kein Schreiben.
  await store.update({ age: 30 });
  assert.deepEqual(store.data, { ...profile, id: "profile" });
  assert.equal((await getAll("profileHistory")).length, historyCountBefore);
});
