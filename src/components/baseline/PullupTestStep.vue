<script setup>
import { ref, computed } from "vue";
import { interpretPullupBaseline } from "../../domain/baseline.js";

const emit = defineEmits(["next"]);

const reps = ref(null);
const submitted = ref(false);
const result = computed(() => (reps.value != null ? interpretPullupBaseline(reps.value) : null));

const resultKey = computed(() => {
  if (result.value === "ASSISTED_VARIANT") return "baseline.pullup.resultAssisted";
  if (result.value === "BODYWEIGHT_LOW_REPS") return "baseline.pullup.resultLowReps";
  if (result.value === "BODYWEIGHT") return "baseline.pullup.resultBodyweight";
  if (result.value === "ADDITIONAL_LOAD") return "baseline.pullup.resultAdditionalLoad";
  return null;
});

function evaluate() {
  submitted.value = true;
}

function next() {
  emit("next", { grip: "pronated", assistance: null, additional_load_kg: 0, repetitions: reps.value });
}
</script>

<template>
  <h1>{{ $t("baseline.pullup.title") }}</h1>
  <p>{{ $t("baseline.pullup.instructions") }}</p>

  <form class="form" @submit.prevent="evaluate">
    <label>
      {{ $t("baseline.pullup.reps") }}
      <input v-model.number="reps" name="pullup_reps" type="number" min="0" max="100" required />
    </label>
    <button type="submit">{{ $t("baseline.calibration.evaluate") }}</button>
  </form>

  <template v-if="submitted && resultKey">
    <p class="result">{{ $t(resultKey) }}</p>
    <button type="button" @click="next">{{ $t("common.next") }}</button>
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

.result {
  margin-top: var(--space-4);
  padding: var(--space-3);
  border-radius: var(--radius);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
}

button {
  padding: var(--space-3);
  border: none;
  border-radius: var(--radius);
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font-size: 1rem;
}
</style>
