import { defineStore } from "pinia";
import { useProfileStore } from "./profile.js";
import { useTrainingLogStore } from "./trainingLog.js";

// Task 20 (Spec §3.1): backs the router guard in src/router/index.js. `ensure()` is the single
// place that loads what the guard needs to decide requiresProfile/requiresBaseline (profile +
// trainingLog, for its `benchmarks`) - memoized via `profileLoaded` so repeated navigations don't
// reload on every route change (profileStore.load()/trainingLog.load() are themselves cheap after
// the first call, but `hasBaseline` must still be derived at least once). `markBaselineDone()` lets
// BaselineAssistantView/BenchmarkView flip it the instant a benchmark is saved, without waiting for
// a trainingLog reload - see their `finish()`.
export const useBootstrapStore = defineStore("bootstrap", {
  state: () => ({
    profileLoaded: false,
    hasBaseline: null,
  }),
  actions: {
    async ensure() {
      if (this.profileLoaded) return;
      const profileStore = useProfileStore();
      const trainingLog = useTrainingLogStore();
      await Promise.all([profileStore.load(), trainingLog.load()]);
      this.hasBaseline = trainingLog.benchmarks.length > 0;
      this.profileLoaded = true;
    },

    markBaselineDone() {
      this.hasBaseline = true;
    },
  },
});
