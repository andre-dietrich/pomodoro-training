<script setup>
import { reactive } from "vue";

const props = defineProps({ modelValue: { type: Object, required: true } });
const emit = defineEmits(["update:modelValue", "finish"]);

const form = reactive({
  dumbbells: { available: true, adjustable: true, minimum_kg_each: 2, maximum_kg_each: 30, increment_kg: 1 },
  bench: { available: true },
  pullup_bar: { available: true },
  resistance_bands: { available: false },
  weighted_vest: { available: false },
  backpack_loading: { available: false },
  ...props.modelValue,
});

function submit() {
  emit("update:modelValue", { ...form });
  emit("finish");
}
</script>

<template>
  <h1>{{ $t("onboarding.equipment.title") }}</h1>
  <form class="form" @submit.prevent="submit">
    <label class="checkbox">
      <input v-model="form.dumbbells.available" name="dumbbells_available" type="checkbox" />
      {{ $t("onboarding.equipment.dumbbellsAvailable") }}
    </label>

    <template v-if="form.dumbbells.available">
      <label class="checkbox indent">
        <input v-model="form.dumbbells.adjustable" name="dumbbells_adjustable" type="checkbox" />
        {{ $t("onboarding.equipment.dumbbellsAdjustable") }}
      </label>
      <label class="indent">
        {{ $t("onboarding.equipment.dumbbellsMin") }}
        <input v-model.number="form.dumbbells.minimum_kg_each" name="dumbbells_min" type="number" min="0" step="0.5" />
      </label>
      <label class="indent">
        {{ $t("onboarding.equipment.dumbbellsMax") }}
        <input v-model.number="form.dumbbells.maximum_kg_each" name="dumbbells_max" type="number" min="0" step="0.5" />
      </label>
      <label class="indent">
        {{ $t("onboarding.equipment.dumbbellsIncrement") }}
        <input v-model.number="form.dumbbells.increment_kg" name="dumbbells_increment" type="number" min="0.5" step="0.5" />
      </label>
    </template>

    <label class="checkbox">
      <input v-model="form.bench.available" name="bench_available" type="checkbox" />
      {{ $t("onboarding.equipment.bench") }}
    </label>

    <label class="checkbox">
      <input v-model="form.pullup_bar.available" name="pullup_bar_available" type="checkbox" />
      {{ $t("onboarding.equipment.pullupBar") }}
    </label>

    <label class="checkbox">
      <input v-model="form.resistance_bands.available" name="resistance_bands_available" type="checkbox" />
      {{ $t("onboarding.equipment.resistanceBands") }}
    </label>

    <label class="checkbox">
      <input v-model="form.weighted_vest.available" name="weighted_vest_available" type="checkbox" />
      {{ $t("onboarding.equipment.weightedVest") }}
    </label>

    <label class="checkbox">
      <input v-model="form.backpack_loading.available" name="backpack_loading_available" type="checkbox" />
      {{ $t("onboarding.equipment.backpackLoading") }}
    </label>

    <button type="submit">{{ $t("common.finish") }}</button>
  </form>
</template>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

label {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  font-size: 0.9rem;
  color: var(--color-text-muted);
}

.checkbox {
  flex-direction: row;
  align-items: center;
  gap: var(--space-2);
}

.indent {
  margin-left: var(--space-6);
}

input[type="number"] {
  padding: var(--space-2);
  border-radius: var(--radius);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
}

button {
  margin-top: var(--space-4);
  padding: var(--space-3);
  border: none;
  border-radius: var(--radius);
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font-size: 1rem;
}
</style>
