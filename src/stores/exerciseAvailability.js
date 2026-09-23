import { defineStore } from "pinia";
import { getAll, put, remove } from "../db/index.js";

// Persönliche Verfügbarkeits-Markierung pro Übung (Nutzer-Entscheidung 2026-08-28): ergänzt die
// bestehende Equipment-Filterung (README §7/§61) um eine manuelle Ausnahme, z.B. wegen fehlendem
// Platz vor Ort oder einer Verletzung - kein README-Spec-Punkt, additive Produktentscheidung.
export const useExerciseAvailabilityStore = defineStore("exerciseAvailability", {
  state: () => ({
    excluded: new Map(),
  }),
  actions: {
    async load() {
      const records = await getAll("exerciseAvailability");
      this.excluded = new Map(records.map((r) => [r.exercise_id, { reason: r.reason, note: r.note }]));
    },
    async exclude(exerciseId, { reason = null, note = "" } = {}) {
      await put("exerciseAvailability", { exercise_id: exerciseId, reason, note });
      this.excluded.set(exerciseId, { reason, note });
    },
    async include(exerciseId) {
      await remove("exerciseAvailability", exerciseId);
      this.excluded.delete(exerciseId);
    },
  },
});
