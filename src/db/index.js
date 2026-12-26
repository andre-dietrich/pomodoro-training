import { openDatabase } from "./schema.js";

function toPlain(value) {
  return JSON.parse(JSON.stringify(value));
}

let dbPromise;

function getDb() {
  if (!dbPromise) dbPromise = openDatabase();
  return dbPromise;
}

export async function getAll(storeName) {
  return (await getDb()).getAll(storeName);
}

export async function get(storeName, key) {
  return (await getDb()).get(storeName, key);
}

export async function put(storeName, value) {
  return (await getDb()).put(storeName, toPlain(value));
}

export async function remove(storeName, key) {
  return (await getDb()).delete(storeName, key);
}

export async function getAllByIndex(storeName, indexName, query) {
  return (await getDb()).getAllFromIndex(storeName, indexName, query);
}

export async function dumpAll() {
  const db = await getDb();
  const tx = db.transaction([...db.objectStoreNames]);
  const entries = [...db.objectStoreNames].map(async (name) => [name, await tx.objectStore(name).getAll()]);
  return Object.fromEntries(await Promise.all(entries));
}

// Ersetzt den gesamten Datenbestand in einer Transaktion: schlägt ein Datensatz fehl, bleibt alles beim Alten.
export async function replaceAll(stores) {
  const db = await getDb();
  const tx = db.transaction([...db.objectStoreNames], "readwrite");
  // Einzelfehler brechen die Transaktion ab und kommen gesammelt über tx.done an.
  const ignore = () => {};
  try {
    for (const name of db.objectStoreNames) {
      const store = tx.objectStore(name);
      store.clear().catch(ignore);
      for (const record of stores[name] ?? []) store.put(record).catch(ignore);
    }
  } catch (error) {
    // Ein synchroner put()-Fehler (z.B. fehlender Schlüssel) bricht die Transaktion nicht von selbst ab.
    tx.done.catch(ignore);
    tx.abort();
    throw error;
  }
  await tx.done;
}
