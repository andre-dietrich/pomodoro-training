import "fake-indexeddb/auto";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { dumpAll, put, replaceAll } from "../db/index.js";
import { DB_VERSION } from "../db/schema.js";
import { encodeBackup } from "../domain/export.js";
import { createBackupCode, readBackupCode, restoreBackup } from "./backup.js";

const PROFILE = { id: "profile", age: 30, note: "Größe – 💪" };
const SET_LOG = { id: "s1", exercise_id: "dumbbell_bench_press", total_external_load_kg: 40, timestamp: "2026-08-24T10:00:00Z" };

function useBrowserStorage(values) {
  const storage = Object.create({
    setItem(key, value) {
      this[key] = value;
    },
  });
  Object.defineProperty(globalThis, "localStorage", {
    value: Object.assign(storage, values),
    configurable: true,
  });
}

beforeEach(async () => {
  await replaceAll({});
  useBrowserStorage({});
});

test("Link-Backup überträgt alle Stores und Einstellungen und ersetzt den Zielbestand (§86)", async () => {
  useBrowserStorage({ "microstrength.theme": "dark", foreign: "x" });
  await put("profile", PROFILE);
  await put("setLogs", SET_LOG);
  await put("favorites", { exercise_id: "pushup" });
  const expected = await dumpAll();
  const code = await createBackupCode();
  assert.match(code, /^[\w-]+$/);

  await replaceAll({ setLogs: [{ ...SET_LOG, id: "old" }] });
  useBrowserStorage({});
  const backup = await readBackupCode(code);
  assert.equal(backup.preferences.foreign, undefined);
  await restoreBackup(backup);

  assert.deepEqual(await dumpAll(), expected);
  assert.equal(localStorage["microstrength.theme"], "dark");
});

test("Abgeschnittene, fremde und zu neue Links werden abgelehnt (§86)", async () => {
  await put("profile", PROFILE);
  const code = await createBackupCode();
  const stores = { profile: [PROFILE] };

  await assert.rejects(readBackupCode(code.slice(0, -20)));
  await assert.rejects(readBackupCode(""));
  await assert.rejects(readBackupCode(await encodeBackup(null)));
  await assert.rejects(readBackupCode(await encodeBackup({ version: DB_VERSION, stores: {} })));
  await assert.rejects(readBackupCode(await encodeBackup({ version: DB_VERSION + 1, stores })));
});

test("Ein fehlerhafter Datensatz lässt die vorhandenen Daten unangetastet (§86)", async () => {
  await put("profile", PROFILE);
  const before = await dumpAll();

  await assert.rejects(restoreBackup({ stores: { profile: [PROFILE], setLogs: [{ reps: 8 }] } }));

  assert.deepEqual(await dumpAll(), before);
});
