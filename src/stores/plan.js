import { defineStore } from "pinia";
import { getAll } from "../db/index.js";
import {
  getDayType,
  generateDayPlan,
  distributeBlocksAcrossWindow,
  getNextBlock,
} from "../domain/planGenerator.js";
import { toLocalDateString } from "../domain/date.js";
import { useExerciseAvailabilityStore } from "./exerciseAvailability.js";

const DAY_WINDOW = { startTime: "08:00", endTime: "18:00" };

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

      if (!dayType) {
        this.blocks = [];
        this.nextBlock = null;
        return;
      }

      const availabilityStore = useExerciseAvailabilityStore();
      await availabilityStore.load();
      const excludedIds = [...availabilityStore.excluded.keys()];

      const plan = generateDayPlan({ dayType, equipment, excludedIds });
      this.blocks = distributeBlocksAcrossWindow(plan.blocks, DAY_WINDOW);

      const today = toLocalDateString(new Date());
      const sessions = await getAll("sessions");
      const completedExerciseIds = sessions
        .filter((s) => s.date === today && s.completed)
        .map((s) => s.exercise_id);

      this.nextBlock = getNextBlock(this.blocks, completedExerciseIds);
    },

    async getLastPerformance(exerciseId) {
      const setLogs = await getAll("setLogs");
      const matching = setLogs
        .filter((log) => log.exercise_id === exerciseId)
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      return matching[0] ?? null;
    },
  },
});
