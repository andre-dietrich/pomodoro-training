import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { setActivePinia, createPinia } from "pinia";
import { useExerciseAvailabilityStore } from "./exerciseAvailability.js";

test("Verfügbarkeits-Store: exclude/include-Zyklus inkl. Grund/Notiz", async () => {
  setActivePinia(createPinia());
  const store = useExerciseAvailabilityStore();

  await store.exclude("pull_up", { reason: "no_equipment", note: "keine Stange vor Ort" });
  assert.deepEqual(store.excluded.get("pull_up"), { reason: "no_equipment", note: "keine Stange vor Ort" });

  await store.include("pull_up");
  assert.equal(store.excluded.has("pull_up"), false);
});

test("Verfügbarkeits-Store: load liest gespeicherte Ausschlüsse aus einer neuen Store-Instanz", async () => {
  setActivePinia(createPinia());
  await useExerciseAvailabilityStore().exclude("hip_thrust", { reason: "injury", note: "" });

  setActivePinia(createPinia());
  const reloaded = useExerciseAvailabilityStore();
  await reloaded.load();
  assert.deepEqual(reloaded.excluded.get("hip_thrust"), { reason: "injury", note: "" });
});
