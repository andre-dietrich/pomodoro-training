import { defineStore } from "pinia";
import { get, put, remove } from "../db/index.js";

// Task 30 (Spec §4.7): persistierter Zwischenstand des Baseline-/Benchmark-Hubs im Objectstore
// `assessmentDrafts` (keyPath `kind`, DB_VERSION 5). README §19 erlaubt, die Initialtests über
// mehrere Tage zu verteilen - jede abgeschlossene Kachel wird daher sofort geschrieben, und der Hub
// zeigt beim nächsten Öffnen "Fortsetzen". Form: `{ kind, startedAt, results: { pushup?, pullup?,
// [exerciseId]? } }`.
export const useAssessmentDraftsStore = defineStore("assessmentDrafts", {
  state: () => ({
    byKind: {},
  }),
  actions: {
    async load(kind) {
      const draft = (await get("assessmentDrafts", kind)) ?? null;
      this.byKind[kind] = draft;
      return draft;
    },

    async save(kind, draft) {
      const record = { ...draft, kind };
      await put("assessmentDrafts", record);
      this.byKind[kind] = record;
      return record;
    },

    // Legt den Entwurf beim ersten Ergebnis an (startedAt) und ergänzt/überschreibt danach nur den
    // einen Ergebnis-Schlüssel. `completedAt` hält fest, wann die Kachel abgeschlossen wurde - §19:
    // die Tests dürfen über mehrere Tage verteilt sein, die SetLogs/Sessions tragen dann dieses
    // Datum statt des Abschlusstags des ganzen Assessments (buildCalibrationRecords).
    async saveResult(kind, key, result, now = new Date()) {
      const current = this.byKind[kind] ?? (await this.load(kind));
      const draft = current ?? { kind, startedAt: now.toISOString(), results: {} };
      const stamped = { ...result, completedAt: now.toISOString() };
      return this.save(kind, { ...draft, results: { ...draft.results, [key]: stamped } });
    },

    async clear(kind) {
      await remove("assessmentDrafts", kind);
      this.byKind[kind] = null;
    },
  },
});
