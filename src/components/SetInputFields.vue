<script setup>
import { useI18n } from "vue-i18n";
import { NumberField, NumberFieldContent, NumberFieldInput, NumberFieldDecrement, NumberFieldIncrement } from "@/components/ui/number-field";
import Stepper from "@/components/Stepper.vue";
import RirPicker from "@/components/RirPicker.vue";

// App-Composite (§3.4): das Last/Wdh/RIR-Trio, gemeinsam für SetLogger.vue (Training) und die
// Baseline-/Benchmark-Erfassung (AssessmentView, Task 24+) - reine Eingabe-Komposition, keine
// eigene Bewertungslogik (die bleibt bei den Aufrufern/domain/progression.js).
const props = defineProps({
  load: { type: Number, default: null },
  reps: { type: Number, required: true },
  rir: { type: Number, default: null },
  equipment: { type: Object, default: null }, // equipmentStore.data?.dumbbells
  showLoad: { type: Boolean, default: true },
  // i18n key for the load label - "training.loadAdded" for bodyweight_plus_load exercises.
  loadLabelKey: { type: String, default: "training.load" },
  targetRir: { type: Number, default: null },
  targetReps: { type: Array, default: () => [0, 100] }, // [min, max]
});
defineEmits(["update:load", "update:reps", "update:rir"]);

const { t } = useI18n();
</script>

<template>
  <div class="flex flex-col gap-4">
    <div v-if="showLoad" class="flex flex-col gap-1">
      <label class="metric-label" for="set_load">{{ t(loadLabelKey) }}</label>
      <NumberField
        id="set_load"
        :model-value="load"
        :min="equipment?.minimum_kg_each ?? 0"
        :step="equipment?.increment_kg ?? 1"
        @update:model-value="(v) => $emit('update:load', v ?? null)"
      >
        <NumberFieldContent>
          <NumberFieldDecrement />
          <NumberFieldInput />
          <NumberFieldIncrement />
        </NumberFieldContent>
      </NumberField>
    </div>

    <Stepper
      :model-value="reps"
      :min="0"
      :max="Math.max(targetReps[1] ?? 100, reps, 100)"
      :label="t('training.reps')"
      :aria-label="t('training.reps')"
      @update:model-value="(v) => $emit('update:reps', v)"
    />

    <RirPicker :model-value="rir" :target-rir="targetRir" @update:model-value="(v) => $emit('update:rir', v)" />
  </div>
</template>
