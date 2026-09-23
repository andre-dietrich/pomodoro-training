<script setup>
import { ref, computed } from "vue";
import { interpretPullupBaseline } from "../../domain/baseline.js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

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
      <Input v-model.number="reps" name="pullup_reps" type="number" min="0" max="100" required />
    </label>
    <Button type="submit">{{ $t("baseline.calibration.evaluate") }}</Button>
  </form>

  <template v-if="submitted && resultKey">
    <Card class="result">{{ $t(resultKey) }}</Card>
    <Button type="button" class="mt-4" @click="next">{{ $t("common.next") }}</Button>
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

.result {
  margin-top: var(--space-4);
  padding: var(--space-3);
}
</style>
