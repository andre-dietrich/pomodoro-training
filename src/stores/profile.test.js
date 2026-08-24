import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { setActivePinia, createPinia } from "pinia";
import { useProfileStore } from "./profile.js";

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
