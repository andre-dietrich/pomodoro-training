import { dumpAll, replaceAll } from "../db/index.js";
import { DB_VERSION } from "../db/schema.js";
import { decodeBackup, encodeBackup } from "../domain/export.js";

// Sprache, Erscheinungsbild und zuletzt gewählte Prognose-Kennzahl liegen in localStorage statt in IndexedDB.
const PREFERENCE_PREFIX = "microstrength.";

function preferenceEntries(preferences) {
  return Object.entries(preferences ?? {}).filter(([key]) => key.startsWith(PREFERENCE_PREFIX));
}

export async function createBackupCode() {
  return encodeBackup({
    version: DB_VERSION,
    stores: await dumpAll(),
    preferences: Object.fromEntries(preferenceEntries(localStorage)),
  });
}

export async function readBackupCode(code) {
  const backup = await decodeBackup(code);
  const lists = Object.values(backup?.stores ?? {});
  if (!(backup?.version <= DB_VERSION) || !lists.every(Array.isArray) || !backup.stores?.profile?.length) {
    throw new Error("Ungültiges Backup");
  }
  return backup;
}

// Die Pinia-Stores halten danach noch den alten Stand - der Aufrufer muss die Seite neu laden.
export async function restoreBackup({ stores, preferences }) {
  await replaceAll(stores);
  for (const [key, value] of preferenceEntries(preferences)) localStorage.setItem(key, value);
}
