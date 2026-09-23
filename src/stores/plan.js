import { defineStore } from "pinia";
import {
  getDayType,
  generateDayPlan,
  distributeBlocksAcrossWindow,
  getNextBlock,
} from "../domain/planGenerator.js";
import { applyScheduleOverrides } from "../domain/calendar.js";
import { toLocalDateString } from "../domain/date.js";
import { useExerciseAvailabilityStore } from "./exerciseAvailability.js";
import { useTrainingLogStore } from "./trainingLog.js";
import { useScheduleStore } from "./schedule.js";

// Exported (Task 27): views/more/ScheduleView.vue reads this to show the (fixed, read-only) daily
// window per row instead of hardcoding "08:00"/"18:00" a second time.
export const DAY_WINDOW = { startTime: "08:00", endTime: "18:00" };

export const usePlanStore = defineStore("plan", {
  state: () => ({
    dayType: null,
    blocks: [],
    nextBlock: null,
  }),
  actions: {
    async loadToday(equipment) {
      const dayType = getDayType(new Date());
      this.dayType = dayType;

      // Vor dem Ruhetag-Return geladen: Heute's Wochenstreifen/DaySheet lesen die Overrides der
      // anderen Tage aus demselben Store, auch wenn heute selbst trainingsfrei ist.
      const scheduleStore = useScheduleStore();
      await scheduleStore.load();

      if (!dayType) {
        this.blocks = [];
        this.nextBlock = null;
        return;
      }

      const availabilityStore = useExerciseAvailabilityStore();
      await availabilityStore.load();
      const excludedIds = [...availabilityStore.excluded.keys()];

      const plan = generateDayPlan({ dayType, equipment, excludedIds });
      const today = toLocalDateString(new Date());

      // Task 22: manuelle Uhrzeit-Verschiebungen aus dem DaySheet (scheduleOverrides) gelten auch
      // für den heutigen Plan - danach nach Uhrzeit sortiert, damit getNextBlock den zeitlich
      // nächsten offenen Block liefert, nicht den ursprünglich ersten.
      this.blocks = applyScheduleOverrides(
        distributeBlocksAcrossWindow(plan.blocks, DAY_WINDOW),
        scheduleStore.forDate(today),
      ).sort((a, b) => a.scheduled_time.localeCompare(b.scheduled_time));

      const trainingLog = useTrainingLogStore();
      await trainingLog.load();
      const completedExerciseIds = trainingLog.completedExerciseIdsFor(today);

      this.nextBlock = getNextBlock(this.blocks, completedExerciseIds);
    },

    async getLastPerformance(exerciseId) {
      const trainingLog = useTrainingLogStore();
      await trainingLog.load();
      const matching = (trainingLog.setLogsByExercise.get(exerciseId) ?? [])
        .slice()
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      return matching[0] ?? null;
    },
  },
});
