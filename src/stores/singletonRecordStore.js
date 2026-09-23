import { defineStore } from "pinia";
import { get, put } from "../db/index.js";

// `load()` is memoized via `loaded` (Task 31 review): many views call it unconditionally on every
// mount/navigation within the same SPA session (see e.g. MoreView.vue, HistoryTab.vue,
// AssessmentView.vue), which otherwise re-reads IndexedDB every single time even though the
// singleton record rarely changes between mounts. `save()` already keeps `data` in sync in memory,
// so a second `load()` call would just re-fetch the same value it already holds - safe to skip.
// `reload()` is the escape hatch for a caller that genuinely needs a fresh read (e.g. after an
// out-of-band IndexedDB write this store didn't make itself); none exists today, but it's here so a
// future one doesn't have to touch this factory.
export function createSingletonRecordStore(storeName, recordId) {
  return defineStore(storeName, {
    state: () => ({
      data: null,
      loaded: false,
    }),
    getters: {
      isComplete: (state) => state.data != null,
    },
    actions: {
      async load() {
        if (this.loaded) return;
        await this.reload();
      },
      async reload() {
        this.data = (await get(storeName, recordId)) ?? null;
        this.loaded = true;
      },
      async save(record) {
        const stored = { ...record, id: recordId };
        await put(storeName, stored);
        this.data = stored;
        this.loaded = true;
      },
    },
  });
}
