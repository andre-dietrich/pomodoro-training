<script setup>
import { ref } from "vue";
import { evaluateCalibrationAttempt, nextCalibrationLoad } from "../../domain/baseline.js";
import ExerciseSteps from "../ExerciseSteps.vue";
import RirHint from "../RirHint.vue";

const props = defineProps({
  exercise: { type: Object, required: true },
  equipment: { type: Object, required: true },
});
const emit = defineEmits(["next"]);

const candidateLoad = ref(null);
const reps = ref(null);
const rir = ref(null);
const feedback = ref(null);
const accepted = ref(false);

function evaluate() {
  const attempt = evaluateCalibrationAttempt({ reps: reps.value, rir: rir.value });

  if (attempt.action === "ACCEPT") {
    accepted.value = true;
    feedback.value = null;
    return;
  }

  const next = nextCalibrationLoad(candidateLoad.value, attempt, props.equipment);
  feedback.value = {
    key: attempt.action === "REDUCE" ? "baseline.calibration.reduce" : "baseline.calibration.increase",
    params: { min: attempt.percentRange[0], max: attempt.percentRange[1], next },
  };
  candidateLoad.value = next;
  reps.value = null;
  rir.value = null;
}

function accept() {
  emit("next", {
    exercise_id: props.exercise.id,
    variation_id: props.exercise.variations[0].id,
    load_each_kg: candidateLoad.value,
    reps: reps.value,
    rir: rir.value,
  });
}
</script>

<template>
  <h1>{{ $t(`exercises.${exercise.id}.name`) }}</h1>
  <ExerciseSteps :exercise="exercise" />

  <form v-if="!accepted" class="form" @submit.prevent="evaluate">
    <p v-if="!feedback" class="hint">{{ $t("baseline.calibration.estimateHint") }}</p>
    <label>
      {{ $t("baseline.calibration.load") }}
      <input v-model.number="candidateLoad" name="calibration_load" type="number" step="0.5" min="0" required />
    </label>
    <label>
      {{ $t("baseline.calibration.reps") }}
      <input v-model.number="reps" name="calibration_reps" type="number" min="0" max="50" required />
    </label>
    <label>
      {{ $t("baseline.calibration.rir") }}
      <input v-model.number="rir" name="calibration_rir" type="number" min="0" max="10" required />
    </label>
    <RirHint :value="rir" />

    <p v-if="feedback" class="feedback card">{{ $t(feedback.key, feedback.params) }}</p>

    <button type="submit" class="btn">{{ $t("baseline.calibration.evaluate") }}</button>
  </form>

  <template v-else>
    <p class="feedback feedback--accepted card">{{ $t("baseline.calibration.accepted") }}</p>
    <button type="button" class="btn" @click="accept">{{ $t("baseline.calibration.accept") }}</button>
  </template>
</template>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin-top: var(--space-4);
}

label {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  font-size: 0.9rem;
  color: var(--color-text-muted);
}

input {
  padding: var(--space-2);
  border-radius: var(--radius);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 1rem;
}

.hint {
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

.feedback {
  padding: var(--space-3);
}

.feedback--accepted {
  border-color: var(--color-success);
  color: var(--color-success);
  margin-top: var(--space-4);
}
</style>
