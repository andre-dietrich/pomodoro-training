import { defineStore } from "pinia";
import { getAll, put } from "../db/index.js";

// Spec Phase 3 §3.1 ("Kalender-Wochengrid → Heute-Wochenstreifen + DaySheet"): manuelle
// Uhrzeit-Verschiebungen einzelner Mikro-Workout-Blöcke. Gleiches Datensatzformat wie der bisherige
// direkte `scheduleOverrides`-put-Pfad in CalendarView.vue ({ id: "<date>_<exercise_id>", date,
// exercise_id, time: "HH:MM" }), damit bestehende Overrides unverändert weiter gelten. Die
// Anwendung auf einen Tagesplan bleibt reine Domain-Logik (domain/calendar.js#applyScheduleOverrides).
export const useScheduleStore = defineStore("schedule", {
  state: () => ({
    overrides: [],
  }),
  getters: {
    forDate: (state) => (date) => state.overrides.filter((o) => o.date === date),
  },
  actions: {
    async load() {
      this.overrides = await getAll("scheduleOverrides");
    },

    async setOverride(date, exerciseId, time) {
      const record = { id: `${date}_${exerciseId}`, date, exercise_id: exerciseId, time };
      await put("scheduleOverrides", record);
      const index = this.overrides.findIndex((o) => o.id === record.id);
      if (index === -1) this.overrides.push(record);
      else this.overrides[index] = record;
      return record;
    },

    // "Trotzdem trainieren": macht einen Ruhetag zum Trainingstag (domain/calendar.js#resolveDayType).
    async setDayType(date, dayType) {
      const record = { id: `${date}_day_type`, date, day_type: dayType };
      await put("scheduleOverrides", record);
      this.overrides = [...this.overrides.filter((o) => o.id !== record.id), record];
      return record;
    },
  },
});
