<script setup>
import { cn } from "@/lib/utils";

// App-Composite (§3.4): der große Zahlen-Hero (z.B. Adherence-%, e1RM, Zielgewicht) - `value`/`unit`
// bilden die 40px-Headline (.metric-value, tabular-nums), `label` ist die kleine Beschriftung
// darüber, `delta` ein bereits fertig formatierter String (siehe lib/format.js#formatDelta) und
// `tone` steuert nur dessen Farbe - alle Formatierung passiert beim Aufrufer, nicht hier.
defineProps({
  value: { type: [String, Number], required: true },
  unit: { type: String, default: null },
  label: { type: String, default: null },
  delta: { type: String, default: null },
  tone: { type: String, default: "muted" }, // "muted" | "success" | "danger"
});

const TONE_CLASS = {
  muted: "text-muted-foreground",
  success: "text-[var(--color-success)]",
  danger: "text-[var(--color-danger)]",
};
</script>

<template>
  <div class="flex flex-col gap-1">
    <span v-if="label" class="metric-label">{{ label }}</span>
    <span class="metric-value text-2xl leading-tight">
      {{ value }}<span v-if="unit" class="ml-1 text-base font-normal text-muted-foreground">{{ unit }}</span>
    </span>
    <span v-if="delta" :class="cn('text-sm font-medium', TONE_CLASS[tone] ?? TONE_CLASS.muted)">{{ delta }}</span>
  </div>
</template>
