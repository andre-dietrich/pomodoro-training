<script setup>
import { ref, computed } from "vue";
import { interpretPushupBaseline } from "../../domain/baseline.js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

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
      <Input v-model.number="reps" name="pushup_reps" type="number" min="0" max="200" required />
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
