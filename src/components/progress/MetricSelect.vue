<script setup>
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Spec Phase 4 §4.3 "Prognose & Ziele" (oberste Zeile): Kennzahl-Auswahl für die Prognose -
// Körpergewicht, BMI, dann jede Übung mit einem Prognose-Eintrag. `options` = [{ value, label }],
// Werte sind dieselben Keys wie scenario.buckets[].byKey (bodyMass | bmi | exercise:<id>).
defineProps({
  modelValue: { type: String, default: null },
  options: { type: Array, required: true },
});
defineEmits(["update:modelValue"]);
</script>

<template>
  <div class="flex flex-col gap-1">
    <label class="sr-only" for="forecast-metric">{{ $t("forecast.metricLabel") }}</label>
    <Select :model-value="modelValue" @update:model-value="$emit('update:modelValue', $event)">
      <SelectTrigger id="forecast-metric" class="h-11 w-full"><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem v-for="opt in options" :key="opt.value" :value="opt.value">{{ opt.label }}</SelectItem>
      </SelectContent>
    </Select>
  </div>
</template>
