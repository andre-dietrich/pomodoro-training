<script setup>
import { ref, computed, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useProfileStore } from "../stores/profile.js";
import { useTrainingLogStore } from "../stores/trainingLog.js";
import { useBootstrapStore } from "../stores/bootstrap.js";
import { EXERCISES } from "../data/exercises.js";
import { toLocalDateString } from "../domain/date.js";
import PushupTestStep from "../components/baseline/PushupTestStep.vue";
import PullupTestStep from "../components/baseline/PullupTestStep.vue";
import BenchmarkTopSetStep from "../components/baseline/BenchmarkTopSetStep.vue";
import StepIndicator from "../components/StepIndicator.vue";
import { Button } from "@/components/ui/button";

const BENCHMARK_DUMBBELL_EXERCISE_IDS = [
  "dumbbell_bench_press",
  "dumbbell_row",
  "bulgarian_split_squat",
  "dumbbell_romanian_deadlift",
  "dumbbell_shoulder_press",
];

const router = useRouter();
const profileStore = useProfileStore();
const trainingLog = useTrainingLogStore();
const bootstrapStore = useBootstrapStore();

const dumbbellExercises = BENCHMARK_DUMBBELL_EXERCISE_IDS.map((id) => EXERCISES.find((e) => e.id === id));

const step = ref("pushup");
const dumbbellIndex = ref(0);
const pushupResult = ref(null);
const pullupResult = ref(null);
const dumbbellResults = ref([]);
const lastLoads = ref({});

const currentDumbbellExercise = computed(() => dumbbellExercises[dumbbellIndex.value]);

const TOTAL_STEPS = 2 + dumbbellExercises.length;
const stepIndex = computed(() => {
  if (step.value === "pushup") return 1;
  if (step.value === "pullup") return 2;
  if (step.value === "dumbbell") return 2 + dumbbellIndex.value + 1;
  return null;
});

onMounted(async () => {
  await profileStore.load();
  await trainingLog.load();

  const setLogs = trainingLog.setLogs;
  for (const exercise of dumbbellExercises) {
    const logs = setLogs
      .filter((l) => l.exercise_id === exercise.id)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    lastLoads.value[exercise.id] = logs[0]?.load_each_kg ?? null;
  }
});

function afterPushup(result) {
  pushupResult.value = result;
  step.value = "pullup";
}

function afterPullup(result) {
  pullupResult.value = result;
  step.value = "dumbbell";
}

function afterDumbbell(result) {
  dumbbellResults.value.push(result);
  if (dumbbellIndex.value < dumbbellExercises.length - 1) {
    dumbbellIndex.value += 1;
  } else {
    finish();
  }
}

function topSetFor(exerciseId) {
  const result = dumbbellResults.value.find((r) => r.exercise_id === exerciseId);
  return result ? { load_each_kg: result.load_each_kg, reps: result.reps, rir: result.rir } : null;
}

async function finish() {
  const now = new Date();
  const date = toLocalDateString(now);

  await trainingLog.saveBenchmark({
    date,
    body_mass_kg: profileStore.data?.body_mass_kg,
    pushup_variant: pushupResult.value.variant,
    pushup_max_reps: pushupResult.value.repetitions,
    pullup_variant: pullupResult.value.grip,
    pullup_added_load_kg: pullupResult.value.additional_load_kg,
    pullup_max_reps: pullupResult.value.repetitions,
    dumbbell_bench_top_set: topSetFor("dumbbell_bench_press"),
    dumbbell_row_top_set: topSetFor("dumbbell_row"),
    split_squat_top_set: topSetFor("bulgarian_split_squat"),
    romanian_deadlift_top_set: topSetFor("dumbbell_romanian_deadlift"),
    shoulder_press_top_set: topSetFor("dumbbell_shoulder_press"),
  });

  for (const result of dumbbellResults.value) {
    const sessionId = crypto.randomUUID();
    const session = {
      id: sessionId,
      date,
      day_type: "benchmark",
      scheduled_time: null,
      actual_time: now.toISOString(),
      exercise_id: result.exercise_id,
      completed: true,
    };
    const setLog = {
      id: crypto.randomUUID(),
      session_id: sessionId,
      exercise_id: result.exercise_id,
      variation_id: result.variation_id,
      load_each_kg: result.load_each_kg,
      total_external_load_kg: result.load_each_kg * 2,
      reps: result.reps,
      rir: result.rir,
      technique_score: "good",
      pain_score: "none",
      timestamp: now.toISOString(),
    };
    await trainingLog.saveCalibrationResult({ session, setLogs: [setLog] });
  }

  bootstrapStore.markBaselineDone();
  step.value = "done";
}

function goToToday() {
  router.push("/");
}
</script>

<template>
  <StepIndicator v-if="stepIndex" :current="stepIndex" :total="TOTAL_STEPS" />

  <PushupTestStep v-if="step === 'pushup'" @next="afterPushup" />
  <PullupTestStep v-else-if="step === 'pullup'" @next="afterPullup" />
  <BenchmarkTopSetStep
    v-else-if="step === 'dumbbell'"
    :key="currentDumbbellExercise.id"
    :exercise="currentDumbbellExercise"
    :suggested-load="lastLoads[currentDumbbellExercise.id]"
    @next="afterDumbbell"
  />

  <template v-else-if="step === 'done'">
    <h1>{{ $t("benchmark.done.title") }}</h1>
    <p>{{ $t("benchmark.done.text") }}</p>
    <Button type="button" class="mt-4" @click="goToToday">{{ $t("common.finish") }}</Button>
  </template>
</template>
