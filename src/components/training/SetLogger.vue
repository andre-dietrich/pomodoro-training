<script setup>
import { ref } from "vue";

const props = defineProps({
  setNumber: { type: Number, required: true },
  recommendedLoad: { type: Number, default: null },
  loadLabelKey: { type: String, default: "training.load" },
  targetReps: { type: Array, required: true },
  targetRir: { type: Array, required: true },
});
const emit = defineEmits(["save"]);

const load = ref(props.recommendedLoad);
const reps = ref(props.targetReps[1]);
const rir = ref(props.targetRir[0]);

function save() {
  emit("save", { load: load.value, reps: reps.value, rir: rir.value });
}
</script>

<template>
  <div class="set-logger">
    <p class="set-logger__label">{{ $t("training.set", { number: setNumber }) }}</p>

    <div class="set-logger__row">
      <label v-if="recommendedLoad != null">
        {{ $t(loadLabelKey) }}
        <input v-model.number="load" name="set_load" type="number" step="0.5" min="0" />
      </label>
      <label>
        {{ $t("training.reps") }}
        <input v-model.number="reps" name="set_reps" type="number" min="0" max="100" />
      </label>
      <label>
        {{ $t("training.rir") }}
        <input v-model.number="rir" name="set_rir" type="number" min="0" max="10" />
      </label>
    </div>

    <button type="button" class="set-logger__confirm" @click="save">✓</button>
  </div>
</template>

<style scoped>
.set-logger {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-4);
  border-radius: var(--radius);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
}

.set-logger__label {
  font-weight: 600;
}

.set-logger__row {
  display: flex;
  gap: var(--space-3);
}

label {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  font-size: 0.8rem;
  color: var(--color-text-muted);
  flex: 1;
}

input {
  padding: var(--space-2);
  border-radius: var(--radius);
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  color: var(--color-text);
  font-size: 1.25rem;
  text-align: center;
}

.set-logger__confirm {
  padding: var(--space-3);
  border: none;
  border-radius: var(--radius);
  background: var(--color-success);
  color: var(--color-accent-contrast);
  font-size: 1.5rem;
}
</style>
