<script setup>
import { ref, computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { EXERCISES } from "../data/exercises.js";
import { getAll, put } from "../db/index.js";
import { useEquipmentStore } from "../stores/equipment.js";
import { getDayType, getTargetForExercise } from "../domain/planGenerator.js";
import { getRecommendedLoad, groupSetLogsIntoExposures } from "../domain/loadRecommendation.js";
import { evaluateExercise } from "../domain/progression.js";
import { toLocalDateString } from "../domain/date.js";
import RestTimer from "../components/training/RestTimer.vue";
import SetLogger from "../components/training/SetLogger.vue";

const SETS_PER_BLOCK = 2;

const route = useRoute();
const router = useRouter();
const equipmentStore = useEquipmentStore();

const exercise = computed(() => EXERCISES.find((e) => e.id === route.query.exercise));
const loading = ref(true);
const phase = ref("set"); // 'set' | 'rest' | 'done'
const currentSetNumber = ref(1);
const recordedSets = ref([]);
const finalStatus = ref(null);

let dayType = null;
let target = null;
let recommendedLoad = null;
let existingSetLogs = [];

const loadLabelKey = computed(() => {
  if (!exercise.value) return "training.load";
  return exercise.value.load_mode === "bodyweight_plus_load" ? "training.loadAdded" : "training.load";
});

const showLoadField = computed(() => exercise.value?.load_mode !== "bodyweight");

onMounted(async () => {
  if (!exercise.value) {
    loading.value = false;
    return;
  }

  await equipmentStore.load();

  dayType = getDayType(new Date()) ?? "A";
  target = getTargetForExercise(exercise.value, dayType);

  const allSetLogs = await getAll("setLogs");
  existingSetLogs = allSetLogs.filter((log) => log.exercise_id === exercise.value.id);
  const lastLog = [...existingSetLogs].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0];
  const currentLoadKg = lastLog?.load_each_kg ?? 0;

  if (showLoadField.value && exercise.value.progression_type === "load") {
    const targetRules = {
      lowerReps: target.repRange[0],
      upperReps: target.repRange[1],
      targetRir: target.rirRange[0],
    };
    const recommendation = getRecommendedLoad({
      setLogs: existingSetLogs,
      currentLoadKg,
      movementPattern: exercise.value.movement_pattern,
      targetRules,
      equipment: equipmentStore.data?.dumbbells,
    });
    recommendedLoad = recommendation.loadKg;
  } else if (showLoadField.value) {
    recommendedLoad = currentLoadKg;
  }

  loading.value = false;
});

function onSetSaved({ load, reps, rir }) {
  recordedSets.value.push({ load, reps, rir });

  if (currentSetNumber.value < SETS_PER_BLOCK) {
    phase.value = "rest";
  } else {
    finish();
  }
}

function afterRest() {
  currentSetNumber.value += 1;
  phase.value = "set";
}

async function finish() {
  const sessionId = crypto.randomUUID();
  const now = new Date();

  await put("sessions", {
    id: sessionId,
    date: toLocalDateString(now),
    day_type: dayType,
    scheduled_time: null,
    actual_time: now.toISOString(),
    exercise_id: exercise.value.id,
    completed: true,
  });

  const newLogs = [];
  for (const set of recordedSets.value) {
    const log = {
      id: crypto.randomUUID(),
      session_id: sessionId,
      exercise_id: exercise.value.id,
      variation_id: exercise.value.variations[0].id,
      load_each_kg: set.load ?? null,
      total_external_load_kg: set.load != null ? set.load * 2 : null,
      reps: set.reps,
      rir: set.rir,
      technique_score: "good",
      pain_score: "none",
      timestamp: now.toISOString(),
    };
    await put("setLogs", log);
    newLogs.push(log);
  }

  const targetRules = { lowerReps: target.repRange[0], upperReps: target.repRange[1], targetRir: target.rirRange[0] };
  const history = groupSetLogsIntoExposures([...existingSetLogs, ...newLogs]);
  finalStatus.value = evaluateExercise(history, targetRules).status;

  phase.value = "done";
}

function backToToday() {
  router.push("/");
}
</script>

<template>
  <h1>{{ $t("nav.training") }}</h1>

  <template v-if="!loading && exercise">
    <h2>{{ $t(`exercises.${exercise.id}.name`) }}</h2>

    <SetLogger
      v-if="phase === 'set'"
      :key="currentSetNumber"
      :set-number="currentSetNumber"
      :recommended-load="showLoadField ? recommendedLoad : null"
      :load-label-key="loadLabelKey"
      :target-reps="target.repRange"
      :target-rir="target.rirRange"
      @save="onSetSaved"
    />

    <template v-else-if="phase === 'rest'">
      <p>{{ $t("training.rest") }}</p>
      <RestTimer :seconds="150" @done="afterRest" />
      <button type="button" @click="afterRest">{{ $t("training.continue") }}</button>
    </template>

    <template v-else-if="phase === 'done'">
      <h3>{{ $t("training.done.title") }}</h3>
      <p>{{ $t(`training.done.${finalStatus}`) }}</p>
      <button type="button" @click="backToToday">{{ $t("training.done.back") }}</button>
    </template>
  </template>

  <p v-else-if="!loading">{{ $t("training.placeholder") }}</p>
</template>

<style scoped>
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
