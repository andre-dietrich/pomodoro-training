<script setup>
import { computed } from "vue";
import { toLocalDateString } from "../../domain/date.js";

const props = defineProps({
  points: { type: Array, required: true }, // [{ t: number, value: number }]
  width: { type: Number, default: 320 },
  height: { type: Number, default: 120 },
  formatValue: { type: Function, default: (v) => v.toFixed(1) },
});

const PADDING_TOP = 16;
const PADDING_BOTTOM = 32; // room for the y-axis floor label + x-axis date labels
const PADDING_X = 8;
const GRID_LINES = 3; // subtle interior lines

function formatDate(t) {
  return toLocalDateString(new Date(t)).slice(5); // MM-DD
}

const scaled = computed(() => {
  if (props.points.length === 0) return { path: "", floorLabel: "", ceilLabel: "", startDate: "", endDate: "", gridY: [] };

  const values = props.points.map((p) => p.value);
  const times = props.points.map((p) => p.t);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const rawRange = rawMax - rawMin;
  // §53/§94: pad around the actual data range instead of pinning the axis to 0. For a
  // small-range absolute reading (e.g. e1RM 78-82kg), a 0-anchored axis crushes a real
  // week-to-week trend below visual resolution - the opposite misreading of the same
  // "don't hide/overstate small changes" rule. A near-flat series still gets a minimum
  // amount of padding so the line doesn't collapse onto a single pixel row.
  const padding = Math.max(rawRange * 0.125, Math.abs(rawMax || 1) * 0.05);
  const axisMin = rawMin - padding;
  const axisMax = rawMax + padding;
  const minTime = Math.min(...times);
  const maxTime = Math.max(...times);

  const valueRange = axisMax - axisMin || 1;
  const timeRange = maxTime - minTime || 1;

  const innerWidth = props.width - PADDING_X * 2;
  const innerHeight = props.height - PADDING_TOP - PADDING_BOTTOM;

  const coords = props.points.map((p) => {
    const x = PADDING_X + ((p.t - minTime) / timeRange) * innerWidth;
    const y = PADDING_TOP + innerHeight - ((p.value - axisMin) / valueRange) * innerHeight;
    return `${x},${y}`;
  });

  const gridY = Array.from({ length: GRID_LINES }, (_, i) => PADDING_TOP + (innerHeight * (i + 1)) / (GRID_LINES + 1));

  return {
    path: coords.join(" "),
    floorLabel: props.formatValue(axisMin),
    ceilLabel: props.formatValue(axisMax),
    startDate: formatDate(minTime),
    endDate: formatDate(maxTime),
    gridY,
  };
});
</script>

<template>
  <svg :width="width" :height="height" class="line-chart" role="img">
    <template v-if="points.length > 1">
      <line
        v-for="y in scaled.gridY"
        :key="y"
        :x1="PADDING_X"
        :x2="width - PADDING_X"
        :y1="y"
        :y2="y"
        class="line-chart__gridline"
      />
      <polyline :points="scaled.path" fill="none" stroke="var(--color-accent)" stroke-width="2" />
      <text :x="PADDING_X" :y="12" class="line-chart__label">{{ scaled.ceilLabel }}</text>
      <text :x="PADDING_X" :y="height - PADDING_BOTTOM + 12" class="line-chart__label">{{ scaled.floorLabel }}</text>
      <text :x="PADDING_X" :y="height - 6" class="line-chart__label">{{ scaled.startDate }}</text>
      <text :x="width - PADDING_X" :y="height - 6" text-anchor="end" class="line-chart__label">{{ scaled.endDate }}</text>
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

.line-chart__gridline {
  stroke: var(--color-border);
  stroke-width: 1;
}

.line-chart__empty {
  font-size: 12px;
  fill: var(--color-text-muted);
}
</style>
