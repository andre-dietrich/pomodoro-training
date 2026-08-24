<script setup>
import { onMounted, ref, computed } from "vue";
import { useRouter } from "vue-router";
import { useProfileStore } from "../stores/profile.js";
import { useEquipmentStore } from "../stores/equipment.js";
import { usePlanStore } from "../stores/plan.js";
import { getAll } from "../db/index.js";
import { EXERCISES } from "../data/exercises.js";
import { getTargetForExercise } from "../domain/planGenerator.js";
import { isBenchmarkDue } from "../domain/benchmark.js";

const router = useRouter();
const profileStore = useProfileStore();
const equipmentStore = useEquipmentStore();
const planStore = usePlanStore();

const loading = ref(true);
const lastPerformance = ref(null);
const benchmarkDue = ref(false);

const nextExercise = computed(() =>
  planStore.nextBlock ? EXERCISES.find((e) => e.id === planStore.nextBlock.exercise_id) : null,
);

const target = computed(() =>
  nextExercise.value ? getTargetForExercise(nextExercise.value, planStore.dayType) : null,
);

onMounted(async () => {
  await profileStore.load();
  if (!profileStore.isComplete) {
    router.replace("/onboarding");
    return;
  }

  const benchmarks = await getAll("benchmarks");
  if (benchmarks.length === 0) {
    router.replace("/baseline");
    return;
  }
  benchmarkDue.value = isBenchmarkDue(benchmarks, new Date());

  await equipmentStore.load();
  await planStore.loadToday(equipmentStore.data);

  if (planStore.nextBlock) {
    lastPerformance.value = await planStore.getLastPerformance(planStore.nextBlock.exercise_id);
  }

  loading.value = false;
});

function startTraining() {
  router.push({ path: "/training", query: { exercise: planStore.nextBlock.exercise_id } });
}
</script>

<template>
  <h1>{{ $t("nav.today") }}</h1>

  <template v-if="!loading">
    <div v-if="benchmarkDue" class="benchmark-banner">
      <strong>{{ $t("benchmark.due") }}</strong>
      <p>{{ $t("benchmark.dueText") }}</p>
      <router-link to="/benchmark">{{ $t("benchmark.start") }}</router-link>
    </div>

    <p v-if="planStore.dayType === null">{{ $t("today.restDay") }}</p>

    <template v-else-if="nextExercise">
      <h2>{{ $t(`exercises.${nextExercise.id}.name`) }}</h2>
      <p>
        {{
          $t("today.target", {
            sets: 2,
            repMin: target.repRange[0],
            repMax: target.repRange[1],
            rirMin: target.rirRange[0],
            rirMax: target.rirRange[1],
          })
        }}
      </p>
      <p v-if="lastPerformance">
        {{ $t("today.lastTime", { reps: lastPerformance.reps, rir: lastPerformance.rir }) }}
      </p>
      <p v-else>{{ $t("today.noPreviousData") }}</p>

      <button type="button" @click="startTraining">{{ $t("today.start") }}</button>
    </template>

    <p v-else>{{ $t("today.allDone") }}</p>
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

button {
  margin-top: var(--space-4);
  padding: var(--space-3);
  border: none;
  border-radius: var(--radius);
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font-size: 1rem;
}
</style>
