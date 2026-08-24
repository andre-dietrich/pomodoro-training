<script setup>
import { ref } from "vue";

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
  <p>{{ $t("benchmark.topSetInstructions") }}</p>

  <form class="form" @submit.prevent="next">
    <label>
      {{ $t("baseline.calibration.load") }}
      <input v-model.number="load" name="topset_load" type="number" step="0.5" min="0" required />
    </label>
    <label>
      {{ $t("baseline.calibration.reps") }}
      <input v-model.number="reps" name="topset_reps" type="number" min="1" max="20" required />
    </label>
    <label>
      {{ $t("baseline.calibration.rir") }}
      <input v-model.number="rir" name="topset_rir" type="number" min="0" max="10" required />
    </label>

    <button type="submit">{{ $t("common.next") }}</button>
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

input {
  padding: var(--space-2);
  border-radius: var(--radius);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 1rem;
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
