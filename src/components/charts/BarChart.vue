<script setup>
import { computed, ref } from "vue";
import { useElementSize } from "@vueuse/core";

// Mockup-Brief 2026-08-28 Batch 6 ("Wöchentliche Hard Sets"-Card): optionales `target` je Balken
// (null/undefined = kein Zielwert -> unverändertes Verhalten, Akzentfarbe wie bisher). Mit
// gesetztem `target` bekommt der Balken eine gestrichelte Ziel-Referenzlinie und wechselt die
// Füllfarbe je nach erreicht/nicht erreicht.
const props = defineProps({
  bars: { type: Array, required: true }, // [{ label: string, value: number, target?: number|null }]
  width: { type: Number, default: null },
  height: { type: Number, default: 140 },
});

const PADDING = 24;
const GAP = 8;
const GRID_LINES = 3; // dezente Zwischenlinien; die Grundlinie (0) ist bereits die Balken-Basis (§53/§94)
const MIN_LABEL_BAR_WIDTH = 28; // schmalere Balken bekommen keinen Werte-Text (würde überlappen)

const wrapperRef = ref(null);
const { width: measuredWidth } = useElementSize(wrapperRef);

// Task 21: responsive Breite wie LineChart - gemessene Pixelbreite wird zur viewBox-Breite, damit
// Text bei jeder Container-Breite unverzerrt bleibt (1:1-Skalierung).
const width = computed(() => props.width ?? (measuredWidth.value > 0 ? Math.round(measuredWidth.value) : 320));

const layout = computed(() => {
  if (props.bars.length === 0) return [];

  const targets = props.bars.filter((b) => b.target != null).map((b) => b.target);
  const maxValue = Math.max(...props.bars.map((b) => b.value), ...targets, 1);
  const innerWidth = width.value - PADDING * 2;
  const innerHeight = props.height - PADDING * 2;
  const barWidth = (innerWidth - GAP * (props.bars.length - 1)) / props.bars.length;

  return props.bars.map((bar, i) => {
    const barHeight = (bar.value / maxValue) * innerHeight;
    const hasTarget = bar.target != null;
    return {
      label: bar.label,
      value: bar.value,
      x: PADDING + i * (barWidth + GAP),
      y: PADDING + innerHeight - barHeight,
      width: barWidth,
      height: barHeight,
      fill: hasTarget ? `var(${bar.value >= bar.target ? "--color-success" : "--color-warning"})` : "var(--color-accent)",
      targetY: hasTarget ? PADDING + innerHeight - (bar.target / maxValue) * innerHeight : null,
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
  <div ref="wrapperRef" class="bar-chart-wrapper">
    <svg
      :width="props.width ? width : '100%'"
      :height="height"
      :viewBox="`0 0 ${width} ${height}`"
      class="bar-chart"
      role="img"
    >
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
        <rect :x="bar.x" :y="bar.y" :width="bar.width" :height="bar.height" :fill="bar.fill" rx="3" />
        <line
          v-if="bar.targetY != null"
          :x1="bar.x"
          :x2="bar.x + bar.width"
          :y1="bar.targetY"
          :y2="bar.targetY"
          class="bar-chart__target"
        />
        <text :x="bar.x + bar.width / 2" :y="height - 6" text-anchor="middle" class="bar-chart__label">
          {{ bar.label }}
        </text>
        <text
          v-if="bar.width >= MIN_LABEL_BAR_WIDTH"
          :x="bar.x + bar.width / 2"
          :y="bar.y - 4"
          text-anchor="middle"
          class="bar-chart__value"
        >
          {{ bar.value }}
        </text>
      </g>
      <text v-if="layout.length === 0" :x="width / 2" :y="height / 2" text-anchor="middle" class="bar-chart__label">
        {{ $t("progress.notEnoughData") }}
      </text>
    </svg>
  </div>
</template>

<style scoped>
.bar-chart-wrapper {
  display: block;
  width: 100%;
}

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

.bar-chart__target {
  stroke: var(--color-text-muted);
  stroke-width: 1.5;
  stroke-dasharray: 3 2;
}
</style>
