import { defineStore } from "pinia";
import { getAll, put, remove } from "../db/index.js";

export const useFavoritesStore = defineStore("favorites", {
  state: () => ({
    ids: new Set(),
  }),
  actions: {
    async load() {
      const records = await getAll("favorites");
      this.ids = new Set(records.map((r) => r.exercise_id));
    },
    async toggle(exerciseId) {
      if (this.ids.has(exerciseId)) {
        await remove("favorites", exerciseId);
        this.ids.delete(exerciseId);
      } else {
        await put("favorites", { exercise_id: exerciseId });
        this.ids.add(exerciseId);
      }
    },
  },
});
