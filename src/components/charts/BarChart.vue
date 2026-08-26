<script setup>
import { computed } from "vue";

const props = defineProps({
  bars: { type: Array, required: true }, // [{ label: string, value: number }]
  width: { type: Number, default: 320 },
  height: { type: Number, default: 120 },
});

const PADDING = 24;
const GAP = 8;
const GRID_LINES = 3; // dezente Zwischenlinien; die Grundlinie (0) ist bereits die Balken-Basis (§53/§94)

const layout = computed(() => {
  if (props.bars.length === 0) return [];

  const maxValue = Math.max(...props.bars.map((b) => b.value), 1);
  const innerWidth = props.width - PADDING * 2;
  const innerHeight = props.height - PADDING * 2;
  const barWidth = (innerWidth - GAP * (props.bars.length - 1)) / props.bars.length;

  return props.bars.map((bar, i) => {
    const barHeight = (bar.value / maxValue) * innerHeight;
    return {
      label: bar.label,
      value: bar.value,
      x: PADDING + i * (barWidth + GAP),
      y: PADDING + innerHeight - barHeight,
      width: barWidth,
      height: barHeight,
    };
  });
});

const gridY = computed(() => {
  if (props.bars.length === 0) return [];
  const innerHeight = props.height - PADDING * 2;
  return Array.from({ length: GRID_LINES }, (_, i) => PADDING + (innerHeight * (i + 1)) / (GRID_LINES + 1));
});
</script>

<template>
  <svg :width="width" :height="height" class="bar-chart" role="img">
    <line
      v-for="y in gridY"
      :key="y"
      :x1="PADDING"
      :x2="width - PADDING"
      :y1="y"
      :y2="y"
      class="bar-chart__gridline"
    />
    <line
      :x1="PADDING"
      :x2="width - PADDING"
      :y1="height - PADDING"
      :y2="height - PADDING"
      class="bar-chart__zeroline"
    />
    <g v-for="bar in layout" :key="bar.label">
      <rect :x="bar.x" :y="bar.y" :width="bar.width" :height="bar.height" fill="var(--color-accent)" rx="3" />
      <text :x="bar.x + bar.width / 2" :y="height - 6" text-anchor="middle" class="bar-chart__label">
        {{ bar.label }}
      </text>
      <text :x="bar.x + bar.width / 2" :y="bar.y - 4" text-anchor="middle" class="bar-chart__value">
        {{ bar.value }}
      </text>
    </g>
    <text v-if="layout.length === 0" :x="width / 2" :y="height / 2" text-anchor="middle" class="bar-chart__label">
      {{ $t("progress.notEnoughData") }}
    </text>
  </svg>
</template>

<style scoped>
.bar-chart__label {
  font-size: 10px;
  fill: var(--color-text-muted);
}

.bar-chart__value {
  font-size: 11px;
  fill: var(--color-text);
}

.bar-chart__gridline {
  stroke: var(--color-border);
  stroke-width: 1;
}

.bar-chart__zeroline {
  stroke: var(--color-border);
  stroke-width: 1.5;
}
</style>
