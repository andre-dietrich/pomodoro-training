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
