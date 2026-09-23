<script setup>
import { ref, computed, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useProfileStore } from "../stores/profile.js";
import { useEquipmentStore } from "../stores/equipment.js";
import { useTrainingLogStore } from "../stores/trainingLog.js";
import { useBootstrapStore } from "../stores/bootstrap.js";
import { EXERCISES } from "../data/exercises.js";
import { toLocalDateString } from "../domain/date.js";
import PushupTestStep from "../components/baseline/PushupTestStep.vue";
import PullupTestStep from "../components/baseline/PullupTestStep.vue";
import DumbbellCalibrationStep from "../components/baseline/DumbbellCalibrationStep.vue";
import StepIndicator from "../components/StepIndicator.vue";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const BASELINE_DUMBBELL_EXERCISE_IDS = [
  "dumbbell_bench_press",
  "dumbbell_row",
  "bulgarian_split_squat",
  "dumbbell_romanian_deadlift",
  "dumbbell_shoulder_press",
];

const router = useRouter();
const profileStore = useProfileStore();
const equipmentStore = useEquipmentStore();
const bootstrapStore = useBootstrapStore();
const trainingLog = useTrainingLogStore();

const dumbbellExercises = BASELINE_DUMBBELL_EXERCISE_IDS.map((id) => EXERCISES.find((e) => e.id === id));

const step = ref("intro");
const dumbbellIndex = ref(0);
const pushupResult = ref(null);
const pullupResult = ref(null);
const dumbbellResults = ref([]);

const currentDumbbellExercise = computed(() => dumbbellExercises[dumbbellIndex.value]);

// Total step count across the whole baseline flow (pushup + pullup + one per dumbbell
// exercise). README §19 allows spreading tests across multiple days, but this view has
// no persistence of in-progress state (step/dumbbellIndex/results are plain refs, only
// written to IndexedDB in finish()) — closing the app mid-flow loses position. So this
// only tracks progress within the current session/mount, not true cross-day progress.
// ponytail: cross-day resume not implemented; add persisted step/results if users
// regularly abandon and resume the flow across days.
const TOTAL_STEPS = 2 + dumbbellExercises.length;
const stepIndex = computed(() => {
  if (step.value === "pushup") return 1;
  if (step.value === "pullup") return 2;
  if (step.value === "dumbbell") return 2 + dumbbellIndex.value + 1;
  return null;
});

onMounted(async () => {
  if (!profileStore.data) await profileStore.load();
  if (!equipmentStore.data) await equipmentStore.load();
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
      day_type: "calibration",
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
  <template v-if="step === 'intro'">
    <!-- Mockup-Brief 2026-08-28, Batch 12 Punkt 4: kurze CTA-Karte im bestehenden Card-Stil
         (Motivationstext + Start-Button), bewusst OHNE die in Batch 5 zurückgestellte
         7-Kachel-Übersicht/Safety-Check-Card - das bleibt eigener Neubau-Batch, falls gewünscht. -->
    <Card class="baseline-intro">
      <h1>{{ $t("baseline.intro.title") }}</h1>
      <p>{{ $t("baseline.intro.text") }}</p>
      <Button type="button" class="mt-4" @click="step = 'pushup'">{{ $t("baseline.intro.start") }}</Button>
    </Card>
  </template>

  <StepIndicator v-if="stepIndex" :current="stepIndex" :total="TOTAL_STEPS" />

  <PushupTestStep v-if="step === 'pushup'" @next="afterPushup" />
  <PullupTestStep v-else-if="step === 'pullup'" @next="afterPullup" />
  <DumbbellCalibrationStep
    v-else-if="step === 'dumbbell'"
    :key="currentDumbbellExercise.id"
    :exercise="currentDumbbellExercise"
    :equipment="equipmentStore.data.dumbbells"
    @next="afterDumbbell"
  />

  <template v-else-if="step === 'done'">
    <h1>{{ $t("baseline.done.title") }}</h1>
    <p>{{ $t("baseline.done.text") }}</p>
    <Button type="button" class="mt-4" @click="goToToday">{{ $t("common.finish") }}</Button>
  </template>
</template>

<style scoped>
.baseline-intro {
  padding: var(--space-4);
}

.baseline-intro h1 {
  margin-top: 0;
}
</style>
