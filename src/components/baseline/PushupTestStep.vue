<script setup>
import { ref, computed } from "vue";
import { interpretPushupBaseline } from "../../domain/baseline.js";

const emit = defineEmits(["next"]);

const reps = ref(null);
const submitted = ref(false);
const result = computed(() => (reps.value != null ? interpretPushupBaseline(reps.value) : null));

const resultKey = computed(() => {
  if (result.value === "EASIER_VARIANT") return "baseline.pushup.resultEasier";
  if (result.value === "SUITABLE") return "baseline.pushup.resultSuitable";
  if (result.value === "HARDER_VARIANT_OR_LOAD") return "baseline.pushup.resultHarder";
  return null;
});

function evaluate() {
  submitted.value = true;
}

function next() {
  emit("next", { variant: "standard", repetitions: reps.value, technical_failure: true });
}
</script>

<template>
  <h1>{{ $t("baseline.pushup.title") }}</h1>
  <p>{{ $t("baseline.pushup.instructions") }}</p>

  <form class="form" @submit.prevent="evaluate">
    <label>
      {{ $t("baseline.pushup.reps") }}
      <input v-model.number="reps" name="pushup_reps" type="number" min="0" max="200" required />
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
