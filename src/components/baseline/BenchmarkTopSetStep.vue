<script setup>
import { ref } from "vue";
import ExerciseSteps from "../ExerciseSteps.vue";
import RirHint from "../RirHint.vue";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const props = defineProps({
  exercise: { type: Object, required: true },
  suggestedLoad: { type: Number, default: null },
});
const emit = defineEmits(["next"]);

const load = ref(props.suggestedLoad);
const reps = ref(8);
const rir = ref(1);

function next() {
  emit("next", {
    exercise_id: props.exercise.id,
    variation_id: props.exercise.variations[0].id,
    load_each_kg: load.value,
    reps: reps.value,
    rir: rir.value,
  });
}
</script>

<template>
  <h1>{{ $t(`exercises.${exercise.id}.name`) }}</h1>
  <ExerciseSteps :exercise="exercise" />
  <p>{{ $t("benchmark.topSetInstructions") }}</p>

  <form class="form" @submit.prevent="next">
    <label>
      {{ $t("baseline.calibration.load") }}
      <Input v-model.number="load" name="topset_load" type="number" step="0.5" min="0" required />
    </label>
    <label>
      {{ $t("baseline.calibration.reps") }}
      <Input v-model.number="reps" name="topset_reps" type="number" min="1" max="20" required />
    </label>
    <label>
      {{ $t("baseline.calibration.rir") }}
      <Input v-model.number="rir" name="topset_rir" type="number" min="0" max="10" required />
    </label>
    <RirHint :value="rir" />

    <Button type="submit">{{ $t("common.next") }}</Button>
  </form>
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

</style>
