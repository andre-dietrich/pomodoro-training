import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { setActivePinia, createPinia } from "pinia";
import { useEquipmentStore } from "./equipment.js";
import { useProfileStore } from "./profile.js";

test("Equipment-Store: eigener IndexedDB-Objectstore, unabhängig vom Profil-Store", async () => {
  setActivePinia(createPinia());
  const equipment = useEquipmentStore();
  const profile = useProfileStore();

  await equipment.save({ dumbbells: { available: true, adjustable: true } });
  await profile.load();

  assert.equal(equipment.isComplete, true);
  assert.equal(profile.isComplete, false, "Equipment darf nicht im Profil-Objectstore landen");
});
