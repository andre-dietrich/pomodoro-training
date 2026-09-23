import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { setActivePinia, createPinia } from "pinia";
import { useEquipmentStore } from "./equipment.js";

// Task 31 Review-Fund: createSingletonRecordStore()'s load() re-read IndexedDB on every call, even
// though save() already keeps `data` in sync in memory - two views mounting one after another (e.g.
// MoreView.vue + HistoryTab.vue both calling equipmentStore.load()) meant a redundant IndexedDB
// round-trip per navigation. `useEquipmentStore` is a direct instance of the factory, so it's used
// here to exercise the factory itself rather than duplicating this against every singleton store.
test("createSingletonRecordStore: load() ist memoisiert - ein zweiter Aufruf liest nicht erneut aus IndexedDB", async () => {
  setActivePinia(createPinia());
  const seed = useEquipmentStore();
  await seed.save({ dumbbells: { available: true, adjustable: true } });

  // Neue Pinia-Instanz simuliert einen frischen Store (loaded: false) über einer bereits gefüllten
  // IndexedDB - wie beim ersten View-Mount nach einem App-Reload.
  setActivePinia(createPinia());
  const store = useEquipmentStore();

  await store.load();
  assert.equal(store.loaded, true);
  const firstData = store.data;
  assert.ok(firstData, "erster load() muss aus IndexedDB laden");

  // idb liefert bei jedem echten get() ein frisch deserialisiertes Objekt (structured clone) -
  // dieselbe Objekt-Referenz nach einem zweiten load() beweist, dass kein zweiter DB-Zugriff
  // stattgefunden hat, ohne db.get() selbst mocken zu müssen.
  await store.load();
  assert.equal(store.data, firstData, "zweiter load() darf `data` nicht durch ein neu gelesenes Objekt ersetzen");

  // reload() bleibt der Fluchtweg für einen bewusst frischen Read.
  await store.reload();
  assert.notEqual(store.data, firstData, "reload() muss tatsächlich neu aus IndexedDB lesen");
  assert.deepEqual(store.data, firstData);
});
