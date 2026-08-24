import { defineStore } from "pinia";
import { get, put } from "../db/index.js";

export function createSingletonRecordStore(storeName, recordId) {
  return defineStore(storeName, {
    state: () => ({
      data: null,
    }),
    getters: {
      isComplete: (state) => state.data != null,
    },
    actions: {
      async load() {
        this.data = (await get(storeName, recordId)) ?? null;
      },
      async save(record) {
        const stored = { ...record, id: recordId };
        await put(storeName, stored);
        this.data = stored;
      },
    },
  });
}
