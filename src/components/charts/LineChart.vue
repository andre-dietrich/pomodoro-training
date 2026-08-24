<script setup>
import { computed } from "vue";

const props = defineProps({
  points: { type: Array, required: true }, // [{ t: number, value: number }]
  width: { type: Number, default: 320 },
  height: { type: Number, default: 120 },
  formatValue: { type: Function, default: (v) => v.toFixed(1) },
});

const PADDING = 24;

const scaled = computed(() => {
  if (props.points.length === 0) return { path: "", minLabel: "", maxLabel: "" };

  const values = props.points.map((p) => p.value);
  const times = props.points.map((p) => p.t);
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const minTime = Math.min(...times);
  const maxTime = Math.max(...times);

  const valueRange = maxValue - minValue || 1;
  const timeRange = maxTime - minTime || 1;

  const innerWidth = props.width - PADDING * 2;
  const innerHeight = props.height - PADDING * 2;

  const coords = props.points.map((p) => {
    const x = PADDING + ((p.t - minTime) / timeRange) * innerWidth;
    const y = PADDING + innerHeight - ((p.value - minValue) / valueRange) * innerHeight;
    return `${x},${y}`;
  });

  return {
    path: coords.join(" "),
    minLabel: props.formatValue(minValue),
    maxLabel: props.formatValue(maxValue),
  };
});
</script>

<template>
  <svg :width="width" :height="height" class="line-chart" role="img">
    <template v-if="points.length > 1">
      <polyline :points="scaled.path" fill="none" stroke="var(--color-accent)" stroke-width="2" />
      <text :x="PADDING" :y="14" class="line-chart__label">{{ scaled.maxLabel }}</text>
      <text :x="PADDING" :y="height - 8" class="line-chart__label">{{ scaled.minLabel }}</text>
    </template>
    <text v-else :x="width / 2" :y="height / 2" text-anchor="middle" class="line-chart__empty">
      {{ $t("progress.notEnoughData") }}
    </text>
  </svg>
</template>

<style scoped>
.line-chart__label {
  font-size: 11px;
  fill: var(--color-text-muted);
}

.line-chart__empty {
  font-size: 12px;
  fill: var(--color-text-muted);
}
</style>
