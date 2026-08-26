<script setup>
import { onMounted, ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { useProfileStore } from "../stores/profile.js";
import { useEquipmentStore } from "../stores/equipment.js";
import { usePlanStore } from "../stores/plan.js";
import { loadBenchmarksOrRedirect } from "../router/index.js";
import { getAll, put } from "../db/index.js";
import { EXERCISES } from "../data/exercises.js";
import { getTargetForExercise, getSetsPerBlock } from "../domain/planGenerator.js";
import { isBenchmarkDue } from "../domain/benchmark.js";
import { isDeloadActiveForExercise, getDeloadReasonForExercise, excludeDeloadSessions } from "../domain/progress.js";
import { getRecommendedLoad, resolveStartingLoadKg } from "../domain/loadRecommendation.js";
import { toLocalDateString } from "../domain/date.js";
import SafetyBanner from "../components/SafetyBanner.vue";
import LoadingSpinner from "../components/LoadingSpinner.vue";
import RecoveryCheckIn from "../components/RecoveryCheckIn.vue";

const BASE_SETS_PER_BLOCK = 2;

const { t } = useI18n();
const router = useRouter();
const profileStore = useProfileStore();
const equipmentStore = useEquipmentStore();
const planStore = usePlanStore();

const loading = ref(true);
const lastPerformance = ref(null);
const benchmarkDue = ref(false);
const deloadActive = ref(false);
const deloadReason = ref(null); // "FATIGUE" | "JOINT_PAIN" | null
const recommendedLoadKg = ref(null); // null: exercise is pure bodyweight, no weight to show (§81)
const todayDateStr = toLocalDateString(new Date());
const todayRecoveryLog = ref(null); // §54: today's recovery check-in, if already logged

const nextExercise = computed(() =>
  planStore.nextBlock ? EXERCISES.find((e) => e.id === planStore.nextBlock.exercise_id) : null,
);

const target = computed(() =>
  nextExercise.value ? getTargetForExercise(nextExercise.value, planStore.dayType, deloadActive.value) : null,
);

const setsPerBlock = computed(() => getSetsPerBlock(BASE_SETS_PER_BLOCK, deloadActive.value));

// §81: Startseite listet Zielgewicht als Pflichtinfo neben Zielwiederholungen/Ziel-RIR.
const targetRepsText = computed(() => {
  if (!target.value) return "";
  const repArgs = { sets: setsPerBlock.value, repMin: target.value.repRange[0], repMax: target.value.repRange[1] };
  if (recommendedLoadKg.value === null) return t("today.targetReps", repArgs);
  return t("today.targetRepsWithLoad", { ...repArgs, load: recommendedLoadKg.value });
});

const deloadTextKey = computed(() => {
  if (deloadReason.value === "FATIGUE") return "benchmark.deload.textFatigue";
  if (deloadReason.value === "JOINT_PAIN") return "benchmark.deload.textJointPain";
  return "benchmark.deload.text";
});

onMounted(async () => {
  try {
    await profileStore.load();
    if (!profileStore.isComplete) {
      router.replace("/onboarding");
      return;
    }

    const benchmarks = await loadBenchmarksOrRedirect(router);
    if (!benchmarks) return;
    benchmarkDue.value = isBenchmarkDue(benchmarks, new Date());

    await equipmentStore.load();
    await planStore.loadToday(equipmentStore.data);

    const recoveryLogs = await getAll("recoveryLogs");
    todayRecoveryLog.value = recoveryLogs.find((log) => log.date === todayDateStr) ?? null;

    if (planStore.nextBlock) {
      lastPerformance.value = await planStore.getLastPerformance(planStore.nextBlock.exercise_id);

      const [setLogs, sessions] = await Promise.all([getAll("setLogs"), getAll("sessions")]);
      const exerciseId = planStore.nextBlock.exercise_id;
      deloadActive.value = isDeloadActiveForExercise({ setLogs, exerciseId, recoveryLogs, sessions, now: new Date() });
      deloadReason.value = getDeloadReasonForExercise({ setLogs, exerciseId, recoveryLogs, sessions });

      // §81: same load-recommendation call as TrainingView.vue (onMounted) — mirrored here so the
      // Startseite can show the target weight instead of only reps/RIR.
      if (nextExercise.value.load_mode !== "bodyweight") {
        const currentLoadKg = resolveStartingLoadKg(
          lastPerformance.value?.load_each_kg,
          nextExercise.value.progression_type,
          equipmentStore.data?.dumbbells,
        );
        if (nextExercise.value.progression_type === "load") {
          const exerciseLogs = excludeDeloadSessions(
            setLogs.filter((log) => log.exercise_id === exerciseId),
            sessions,
          );
          recommendedLoadKg.value = getRecommendedLoad({
            setLogs: exerciseLogs,
            currentLoadKg,
            movementPattern: nextExercise.value.movement_pattern,
            targetRules: {
              lowerReps: target.value.repRange[0],
              upperReps: target.value.repRange[1],
              targetRir: target.value.rirRange[0],
            },
            equipment: equipmentStore.data?.dumbbells,
          }).loadKg;
        } else {
          recommendedLoadKg.value = currentLoadKg;
        }
      }
    }
  } finally {
    loading.value = false;
  }
});

function startTraining() {
  router.push({ path: "/training", query: { exercise: planStore.nextBlock.exercise_id } });
}

async function saveRecoveryLog(record) {
  await put("recoveryLogs", record);
  todayRecoveryLog.value = record;
}
</script>

<template>
  <h1>{{ $t("nav.today") }}</h1>

  <LoadingSpinner v-if="loading" />

  <template v-if="!loading">
    <div v-if="benchmarkDue" class="benchmark-banner">
      <strong>{{ $t("benchmark.due") }}</strong>
      <p>{{ $t("benchmark.dueText") }}</p>
      <router-link to="/benchmark">{{ $t("benchmark.start") }}</router-link>
    </div>

    <SafetyBanner v-if="deloadActive" variant="warning" :title="$t('benchmark.deload.title')">
      {{ $t(deloadTextKey) }}
    </SafetyBanner>

    <p v-if="planStore.dayType === null">{{ $t("today.restDay") }}</p>

    <template v-else-if="nextExercise">
      <h2>{{ $t(`exercises.${nextExercise.id}.name`) }}</h2>

      <div class="today-target">
        <p class="today-target__reps">{{ targetRepsText }}</p>
        <p class="today-target__rir">
          {{ $t("today.targetRir", { rirMin: target.rirRange[0], rirMax: target.rirRange[1] }) }}
        </p>
      </div>

      <p v-if="lastPerformance" class="today-last">
        {{ $t("today.lastTime", { reps: lastPerformance.reps, rir: lastPerformance.rir }) }}
      </p>
      <p v-else class="today-last">{{ $t("today.noPreviousData") }}</p>

      <button type="button" class="btn" @click="startTraining">{{ $t("today.start") }}</button>
    </template>

    <p v-else>{{ $t("today.allDone") }}</p>

    <RecoveryCheckIn :date="todayDateStr" :initial-record="todayRecoveryLog" @save="saveRecoveryLog" />
  </template>
</template>

<style scoped>
.benchmark-banner {
  margin-bottom: var(--space-4);
  padding: var(--space-3);
  border-radius: var(--radius);
  background: var(--color-surface);
  border: 1px solid var(--color-accent);
}

.today-target {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  column-gap: var(--space-3);
  row-gap: var(--space-1);
  margin: var(--space-2) 0;
}

.today-target__reps {
  margin: 0;
  font-size: 2rem;
  font-weight: 700;
  line-height: 1.1;
}

.today-target__rir {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 600;
  color: var(--color-accent);
}

.today-last {
  margin: 0;
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

button {
  margin-top: var(--space-4);
}
</style>
