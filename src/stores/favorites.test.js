import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { setActivePinia, createPinia } from "pinia";
import { useFavoritesStore } from "./favorites.js";
import { useEquipmentStore } from "./equipment.js";

test("Favoriten-Store: toggle setzt und entfernt einen Favoriten, unabhängig vom Equipment-Store", async () => {
  setActivePinia(createPinia());
  const favorites = useFavoritesStore();
  const equipment = useEquipmentStore();

  await favorites.toggle("push_up");
  assert.equal(favorites.ids.has("push_up"), true);

  await favorites.toggle("push_up");
  assert.equal(favorites.ids.has("push_up"), false);
  assert.equal(equipment.isComplete, false, "Favoriten dürfen nicht im Equipment-Objectstore landen");
});

test("Favoriten-Store: load liest gespeicherte Favoriten aus einer neuen Store-Instanz", async () => {
  setActivePinia(createPinia());
  await useFavoritesStore().toggle("pull_up");

  setActivePinia(createPinia());
  const reloaded = useFavoritesStore();
  await reloaded.load();
  assert.equal(reloaded.ids.has("pull_up"), true);
});
