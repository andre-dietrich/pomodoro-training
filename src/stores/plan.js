import { defineStore } from "pinia";
import {
  getDayType,
  generateDayPlan,
  distributeBlocksAcrossWindow,
  getNextBlock,
} from "../domain/planGenerator.js";
import { toLocalDateString } from "../domain/date.js";
import { useExerciseAvailabilityStore } from "./exerciseAvailability.js";
import { useTrainingLogStore } from "./trainingLog.js";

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

      const trainingLog = useTrainingLogStore();
      await trainingLog.load();
      const today = toLocalDateString(new Date());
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
