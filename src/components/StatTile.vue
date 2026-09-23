<script setup>
import { Card } from "@/components/ui/card";
import { ArrowUp, ArrowDown } from "@lucide/vue";

// App-Composite (§3.4): kleine Kachel für Schnellübersichten (z.B. TodayView's Quick-Stats,
// ProgressView's KPI-Grid) - Card + Label + Wert + optionalem Delta-Pfeil. `delta` ist eine bereits
// signierte Zahl (>0/</0/0), das Vorzeichen bestimmt nur Pfeilrichtung/Farbe; die Textdarstellung
// selbst kommt vom Aufrufer (z.B. lib/format.js#formatDelta).
defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], required: true },
  unit: { type: String, default: null },
  delta: { type: Number, default: null },
  deltaText: { type: String, default: null },
  icon: { type: [Object, Function], default: null },
});
</script>

<template>
  <Card
    class="flex min-w-0 flex-col gap-1 p-3 transition-transform duration-100 active:translate-y-px active:scale-[0.99] motion-reduce:transition-none"
  >
    <span class="flex items-center gap-1 metric-label truncate" :title="label">
      <component :is="icon" v-if="icon" class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span class="truncate">{{ label }}</span>
    </span>
    <span class="metric-value block break-words text-lg sm:text-xl">
      {{ value }}<span v-if="unit" class="ml-1 text-sm font-normal text-muted-foreground">{{ unit }}</span>
    </span>
    <span
      v-if="deltaText"
      class="flex items-start gap-0.5 break-words text-sm text-muted-foreground"
      :class="{
        'text-[var(--color-success)]': delta > 0,
        'text-[var(--color-danger)]': delta < 0,
      }"
    >
      <ArrowUp v-if="delta > 0" class="h-3 w-3 shrink-0 translate-y-0.5" aria-hidden="true" />
      <ArrowDown v-else-if="delta < 0" class="h-3 w-3 shrink-0 translate-y-0.5" aria-hidden="true" />
      <span class="break-words">{{ deltaText }}</span>
    </span>
  </Card>
</template>
