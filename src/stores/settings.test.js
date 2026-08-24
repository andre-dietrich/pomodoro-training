import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { setActivePinia, createPinia } from "pinia";
import { useSettingsStore } from "./settings.js";

test("Settings-Store: eigener IndexedDB-Objectstore, persistiert Notification-Opt-in", async () => {
  setActivePinia(createPinia());
  const settings = useSettingsStore();

  await settings.save({ notificationsEnabled: true });

  setActivePinia(createPinia());
  const reloaded = useSettingsStore();
  await reloaded.load();

  assert.equal(reloaded.data.notificationsEnabled, true);
});
