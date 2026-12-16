import { defineStore } from "pinia";
import {
  generateDayPlan,
  distributeBlocksAcrossWindow,
  getNextBlock,
  getTargetForExercise,
} from "../domain/planGenerator.js";
import { applyScheduleOverrides, resolveDayType } from "../domain/calendar.js";
import { toLocalDateString } from "../domain/date.js";
import { evaluateExercise, chooseNextDifficultyVariation, resolveCurrentVariation } from "../domain/progression.js";
import { getRecommendedLoad, groupSetLogsIntoExposures, resolveStartingLoadKg } from "../domain/loadRecommendation.js";
import { isDeloadActiveForExercise, getDeloadReasonForExercise, excludeDeloadSessions } from "../domain/progress.js";
import { prescribeSession } from "../domain/athlete/prescribeSession.js";
import { getWarmupPlan } from "../domain/warmup.js";
import { EXERCISES } from "../data/exercises.js";
import { useExerciseAvailabilityStore } from "./exerciseAvailability.js";
import { useTrainingLogStore } from "./trainingLog.js";
import { useScheduleStore } from "./schedule.js";
import { useAthleteStore } from "./athlete.js";
import { useEquipmentStore } from "./equipment.js";

// §104 "Schmerz ... in der letzten Exposition dieser Übung" - eine Exposition ist die ganze Einheit
// (groupSetLogsIntoExposures), nicht ein einzelner Satz: "severe"/"moderate" gewinnt, wenn IRGENDEIN
// Satz der jüngsten Exposition so bewertet wurde.
function lastExposurePainScore(exerciseSetLogs) {
  const exposures = groupSetLogsIntoExposures(exerciseSetLogs);
  const lastExposure = exposures[exposures.length - 1];
  if (!lastExposure) return null;
  const painValues = lastExposure.sets.map((set) => set.pain);
  if (painValues.includes("severe")) return "severe";
  if (painValues.includes("moderate")) return "moderate";
  return painValues[painValues.length - 1] ?? null;
}

function byNewestFirst(a, b) {
  return new Date(b.timestamp) - new Date(a.timestamp);
}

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
      // Vor dem Ruhetag-Return geladen: Heute's Wochenstreifen/DaySheet lesen die Overrides der
      // anderen Tage aus demselben Store, auch wenn heute selbst trainingsfrei ist.
      const scheduleStore = useScheduleStore();
      await scheduleStore.load();

      const dayType = resolveDayType(new Date(), scheduleStore.overrides);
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

    // Final-Review I2: EIN Resolver für die Einheit einer Übung - Heute (NextUnitCard) und Training
    // rufen beide nur das hier auf, damit Variante, letzte Exposition, Lastempfehlung, Laststatus,
    // Leiter-Variantenwechsel, Tagestyp und Vorgabe nie auseinanderlaufen. Erwartet geladene
    // profile/equipment/trainingLog-Stores (athleteStore.ensure()); trainingLog.load() ist memoisiert.
    //   §28/§30  evaluationRules = Basisregeln (getTargetForExercise), Grundlage für Lastempfehlung
    //            und letzte-Exposition-Status - nie die angepasste Anzeige (§105 Punkt 4).
    //   §31/§63  Leiter ohne Zusatzgewicht: READY_TO_PROGRESS in der aktuellen Variante -> nächste
    //            Sprosse; alles Weitere (letzte Leistung, Status, Last) ist auf diese Variante bezogen.
    //   §55      Deload-Sätze zählen nicht für Progression/Lastreduktion der Folgeeinheit.
    //   §105     prescribeSession wendet Rampe/Tagesform auf die Anzeige an (Vorrang 1: Status).
    async resolveSessionPlan(exerciseId, { now = new Date() } = {}) {
      const exercise = EXERCISES.find((e) => e.id === exerciseId);
      if (!exercise) return null;

      const trainingLog = useTrainingLogStore();
      const athleteStore = useAthleteStore();
      const equipmentStore = useEquipmentStore();
      const scheduleStore = useScheduleStore();
      await trainingLog.load();
      await scheduleStore.load();

      const allSetLogs = trainingLog.setLogs;
      const sessions = trainingLog.sessions;
      const recoveryLogs = trainingLog.recoveryLogs;
      const dumbbells = equipmentStore.data?.dumbbells;
      const exerciseSetLogs = allSetLogs.filter((log) => log.exercise_id === exercise.id);

      const dayType = resolveDayType(now, scheduleStore.overrides) ?? "A";
      const deloadActive = isDeloadActiveForExercise({ setLogs: exerciseSetLogs, exerciseId: exercise.id, recoveryLogs, sessions, now });
      const deloadReason = getDeloadReasonForExercise({ setLogs: exerciseSetLogs, exerciseId: exercise.id, recoveryLogs, sessions });

      const base = getTargetForExercise(exercise, dayType, deloadActive);
      const evaluationRules = { lowerReps: base.repRange[0], upperReps: base.repRange[1], targetRir: base.rirRange[0] };

      // §7: "Zusatzgewicht" (Weste/Rucksack) verfügbar.
      const hasAddedWeightEquipment =
        equipmentStore.data?.weighted_vest?.available === true || equipmentStore.data?.backpack_loading?.available === true;

      let variation = resolveCurrentVariation(exercise, exerciseSetLogs);
      let maxDifficultyReached = false;
      if (exercise.progression_type === "bodyweight_ladder" && !hasAddedWeightEquipment) {
        const nonDeloadForVariation = excludeDeloadSessions(
          exerciseSetLogs.filter((log) => log.variation_id === variation.id),
          sessions,
        );
        if (evaluateExercise(groupSetLogsIntoExposures(nonDeloadForVariation), evaluationRules).status === "READY_TO_PROGRESS") {
          const next = chooseNextDifficultyVariation(exercise, variation.id);
          if (next) variation = next;
          else maxDifficultyReached = true;
        }
      }

      const variationSetLogs = exerciseSetLogs.filter((log) => log.variation_id === variation.id);
      const lastPerformance = [...variationSetLogs].sort(byNewestFirst)[0] ?? null;
      const nonDeloadSetLogs = excludeDeloadSessions(variationSetLogs, sessions);
      const lastExposureStatus = evaluateExercise(groupSetLogsIntoExposures(nonDeloadSetLogs), evaluationRules).status;

      const showLoad = exercise.load_mode !== "bodyweight";
      const progressesLoad =
        exercise.progression_type === "load" || (exercise.progression_type === "bodyweight_ladder" && hasAddedWeightEquipment);
      const isEstimatedLoad = lastPerformance?.load_each_kg == null && exercise.progression_type === "load";
      const currentLoadKg = resolveStartingLoadKg(lastPerformance?.load_each_kg, exercise.progression_type, dumbbells);

      let recommendedLoad = null;
      let loadStatus = null;
      if (showLoad && progressesLoad) {
        // §32/§78: Zusatzgewicht bei der Leiter progressiert added_load_kg wie eine Lastübung
        // (Weste/Rucksack haben keine eigene Schrittweite - Hantel-Schritt als nächstbeste Einheit).
        const recommendation = getRecommendedLoad({
          setLogs: nonDeloadSetLogs,
          currentLoadKg,
          movementPattern: exercise.movement_pattern,
          targetRules: evaluationRules,
          equipment: dumbbells,
        });
        recommendedLoad = recommendation.loadKg;
        loadStatus = recommendation.status;
      } else if (showLoad) {
        recommendedLoad = currentLoadKg;
      }

      const athlete = athleteStore.profile;
      const prescription = prescribeSession({ athlete, exercise, dayType, deloadActive, loadStatus, lastExposureStatus });

      // §104: adaptives Warm-up aus den heutigen Sätzen (alle Übungen) + Schmerz der letzten Exposition.
      const today = toLocalDateString(now);
      const byRecency = [...allSetLogs].sort(byNewestFirst);
      const lastLogAny = byRecency[0];
      const lastLogSamePattern = byRecency.find(
        (log) => EXERCISES.find((e) => e.id === log.exercise_id)?.movement_pattern === exercise.movement_pattern,
      );
      const warmup = getWarmupPlan({
        exercise,
        workingLoadKg: recommendedLoad,
        equipment: dumbbells,
        athlete,
        context: {
          setsLoggedToday: allSetLogs.filter((log) => toLocalDateString(new Date(log.timestamp)) === today).length,
          localHour: now.getHours(),
          minutesSinceLastSet: lastLogAny ? (now - new Date(lastLogAny.timestamp)) / 60000 : null,
          minutesSinceLastSetSamePattern: lastLogSamePattern ? (now - new Date(lastLogSamePattern.timestamp)) / 60000 : null,
          lastPainScore: lastExposurePainScore(exerciseSetLogs),
          deloadActive,
        },
      });

      return {
        exercise,
        variation,
        maxDifficultyReached,
        dayType,
        deloadActive,
        deloadReason,
        evaluationRules,
        prescription,
        recommendedLoad,
        isEstimatedLoad,
        hasAddedWeightEquipment,
        lastPerformance,
        loadStatus,
        lastExposureStatus,
        warmup,
        variationSetLogs,
        nonDeloadSetLogs,
      };
    },
  },
});
