<script setup>
import { computed, ref } from "vue";
import { useElementSize } from "@vueuse/core";
import { useI18n } from "vue-i18n";
import { buildScale, toPath, toBandPath, nearestPoint } from "./chartScale.js";

const props = defineProps({
  points: { type: Array, required: true }, // [{ t: number, value: number }]
  width: { type: Number, default: null },
  height: { type: Number, default: null },
  // Smaller, axis/label-free rendering for inline use (e.g. next to a delta chip in SetLogger)
  // instead of ProgressView's full dashboard chart. Fixed pixel size, never responsive - it lives
  // inline next to other small UI, not alone in a card.
  compact: { type: Boolean, default: false },
  // Draws a filled dot on the last point - the "this is the value that just changed" marker.
  highlightLast: { type: Boolean, default: false },
  formatValue: { type: Function, default: (v) => v.toFixed(1) },
  // §51/§107 forecast overlay: [{ t, value, lower, upper, weeksAhead }], projection[0].t === "now".
  // Optional - undefined/null renders exactly like before this overlay existed.
  projection: { type: Array, default: null },
  bandOpacity: { type: Number, default: 0.14 },
  goal: { type: Number, default: null },
  milestones: { type: Array, default: () => [] }, // [{ t, value, label }]
  todayT: { type: Number, default: null },
  xTicks: { type: Number, default: 4 },
  // §53/§94: force the 0-line for absolute counts (reps/sets) instead of padding around the
  // observed range, which would otherwise crush/hide plateaus at that scale.
  yZero: { type: Boolean, default: false },
  // Overrides the x-domain derived from points/projection - ForecastChart pins this to a fixed
  // 12-week window so the chart never silently draws past the horizon.
  xDomain: { type: Array, default: null },
  interactive: { type: Boolean, default: false },
  ariaLabel: { type: String, default: null },
});

const DAY_MS = 24 * 60 * 60 * 1000;
const GRID_LINES = 3; // subtle interior lines, full mode only

const { t, locale } = useI18n();

const wrapperRef = ref(null);
const { width: measuredWidth } = useElementSize(wrapperRef);

// Review fix round 1 #5b: clamp the floating tooltip label to the wrapper's actual pixel width
// using its own measured box width, not a guessed constant - a long "Prognose · 12,3 kg · 5. Nov"
// label near a chart edge must never spill outside the card.
const tooltipRef = ref(null);
const { width: tooltipWidth } = useElementSize(tooltipRef);

// Responsive width for the full chart (measured pixel width becomes the viewBox width, so the SVG
// renders at a true 1:1 scale and text never gets stretched/squashed by CSS scaling); compact stays
// a fixed inline sparkline size, matching its behaviour before this component became responsive.
const width = computed(() => {
  if (props.width) return props.width;
  if (props.compact) return 80;
  return measuredWidth.value > 0 ? Math.round(measuredWidth.value) : 320;
});
const height = computed(() => props.height ?? (props.compact ? 24 : 160));

const padding = computed(() =>
  props.compact ? { top: 2, right: 2, bottom: 2, left: 2 } : { top: 16, right: 8, bottom: 32, left: 8 },
);

const hasHistoryLine = computed(() => props.points.length > 1);
const hasProjection = computed(() => Array.isArray(props.projection) && props.projection.length > 1);
const hasContent = computed(() => hasHistoryLine.value || hasProjection.value);

const domainPoints = computed(() => (props.projection ? [...props.points, ...props.projection] : props.points));

const extraValues = computed(() => {
  const values = [];
  if (props.projection) {
    for (const p of props.projection) {
      if (p.lower != null) values.push(p.lower);
      if (p.upper != null) values.push(p.upper);
    }
  }
  if (props.goal != null) values.push(props.goal);
  for (const m of props.milestones) {
    if (m.value != null) values.push(m.value);
  }
  return values;
});

const scale = computed(() =>
  buildScale({
    points: domainPoints.value,
    extraValues: extraValues.value,
    width: width.value,
    height: height.value,
    padding: padding.value,
    yZero: props.yZero,
    xDomain: props.xDomain,
  }),
);

const historyPath = computed(() => (hasHistoryLine.value ? toPath(props.points, scale.value) : ""));
const projectionPath = computed(() => (hasProjection.value ? toPath(props.projection, scale.value) : ""));
const bandPath = computed(() => (hasProjection.value ? toBandPath(props.projection, scale.value) : ""));

const lastPoint = computed(() => {
  if (!hasHistoryLine.value) return null;
  const p = props.points.at(-1);
  return { x: scale.value.x(p.t), y: scale.value.y(p.value) };
});

const goalY = computed(() => (hasContent.value && props.goal != null ? scale.value.y(props.goal) : null));

const milestonePoints = computed(() =>
  hasContent.value
    ? props.milestones.map((m) => ({ ...m, x: scale.value.x(m.t), y: scale.value.y(m.value) }))
    : [],
);

const todayX = computed(() => (hasContent.value && props.todayT != null ? scale.value.x(props.todayT) : null));

const gridY = computed(() => {
  if (props.compact || !hasContent.value) return [];
  const inner = scale.value.innerHeight;
  return Array.from({ length: GRID_LINES }, (_, i) => padding.value.top + (inner * (i + 1)) / (GRID_LINES + 1));
});

const xTickMarks = computed(() => {
  if (props.compact || !hasContent.value || props.xTicks < 2) return [];
  const { xMin, xMax } = scale.value;
  const spanDays = (xMax - xMin) / DAY_MS;
  const format =
    spanDays < 60
      ? new Intl.DateTimeFormat(locale.value, { day: "numeric", month: "short" })
      : new Intl.DateTimeFormat(locale.value, { month: "short" });
  const n = props.xTicks;
  return Array.from({ length: n }, (_, i) => {
    const time = xMin + (i / (n - 1)) * (xMax - xMin);
    // Review fix round 1 #4: a centre-anchored label at the very first/last tick spills half its
    // width past the viewBox edge and gets clipped ("ug 20" instead of "Aug 20") - the outer two
    // ticks anchor to the inside instead, only interior ticks stay centred.
    const anchor = i === 0 ? "start" : i === n - 1 ? "end" : "middle";
    return { t: time, x: scale.value.x(time), label: format.format(new Date(time)), anchor };
  });
});

// Interactive pointer tooltip: nearest point across history + projection, picked by x only
// (chartScale.nearestPoint) so a touch/drag anywhere over the chart snaps to the closest reading
// regardless of vertical finger position.
const interactivePoints = computed(() => [
  ...props.points.map((p) => ({ ...p, isProjection: false })),
  ...(props.projection ?? []).map((p) => ({ ...p, isProjection: true })),
]);

const tooltip = ref(null);
const dateFormat = computed(() => new Intl.DateTimeFormat(locale.value, { day: "numeric", month: "short" }));

function handlePointer(event) {
  if (!props.interactive || !hasContent.value) return;
  const rect = event.currentTarget.getBoundingClientRect();
  if (rect.width === 0) return;
  const scaleFactor = width.value / rect.width;
  const xPixel = (event.clientX - rect.left) * scaleFactor;
  const nearest = nearestPoint(interactivePoints.value, xPixel, scale.value);
  if (!nearest) return;
  tooltip.value = {
    x: scale.value.x(nearest.t),
    y: scale.value.y(nearest.value),
    label: `${nearest.isProjection ? `${t("chart.forecast")} · ` : ""}${props.formatValue(nearest.value)} · ${dateFormat.value.format(new Date(nearest.t))}`,
  };
}

function handlePointerLeave() {
  tooltip.value = null;
}

// Review fix round 1 #5b: keep the tooltip's own box (centred via CSS translateX(-50%)) fully
// inside the wrapper, using its actually measured width - falls back to a conservative estimate
// before the ResizeObserver has reported a real size (e.g. the very first frame it's shown).
const tooltipLeft = computed(() => {
  if (!tooltip.value) return 0;
  const halfWidth = (tooltipWidth.value || 80) / 2;
  const margin = 4;
  const min = halfWidth + margin;
  const max = width.value - halfWidth - margin;
  if (max < min) return width.value / 2; // chart narrower than the label - just centre it
  return Math.min(Math.max(tooltip.value.x, min), max);
});
</script>

<template>
  <div
    ref="wrapperRef"
    class="line-chart-wrapper"
    :class="{ 'line-chart-wrapper--compact': compact, 'line-chart-wrapper--full': !compact }"
  >
    <svg
      :width="compact || props.width ? width : '100%'"
      :height="height"
      :viewBox="`0 0 ${width} ${height}`"
      preserveAspectRatio="xMidYMid meet"
      class="line-chart"
      :class="{ 'line-chart--interactive': interactive }"
      role="img"
      :aria-label="ariaLabel ?? undefined"
      @pointerdown="handlePointer"
      @pointermove="handlePointer"
      @pointerup="handlePointerLeave"
      @pointercancel="handlePointerLeave"
      @pointerleave="handlePointerLeave"
    >
      <template v-if="hasContent">
        <template v-if="!compact">
          <line
            v-for="y in gridY"
            :key="y"
            :x1="padding.left"
            :x2="width - padding.right"
            :y1="y"
            :y2="y"
            class="line-chart__gridline"
          />
        </template>

        <path
          v-if="bandPath"
          :d="bandPath"
          fill="var(--color-accent)"
          :fill-opacity="bandOpacity"
          stroke="none"
        />

        <line
          v-if="todayX != null"
          :x1="todayX"
          :x2="todayX"
          :y1="padding.top"
          :y2="height - padding.bottom"
          class="line-chart__today-line"
        />

        <line
          v-if="goalY != null"
          :x1="padding.left"
          :x2="width - padding.right"
          :y1="goalY"
          :y2="goalY"
          class="line-chart__goal-line"
        />

        <path
          v-if="historyPath"
          :d="historyPath"
          fill="none"
          stroke="var(--color-accent)"
          stroke-width="2"
        />
        <path
          v-if="projectionPath"
          :d="projectionPath"
          fill="none"
          stroke="var(--color-accent)"
          stroke-width="2"
          stroke-dasharray="4 3"
        />

        <circle
          v-if="highlightLast && lastPoint"
          :cx="lastPoint.x"
          :cy="lastPoint.y"
          r="4"
          fill="var(--color-accent)"
        />

        <g v-for="m in milestonePoints" :key="`${m.t}-${m.label}`" class="line-chart__milestone">
          <circle :cx="m.x" :cy="m.y" r="3" fill="var(--color-text-muted)" />
          <text v-if="!compact" :x="m.x" :y="m.y - 8" text-anchor="middle" class="line-chart__label">
            {{ m.label }}
          </text>
        </g>

        <template v-if="!compact">
          <text
            v-if="goalY != null"
            :x="width - padding.right"
            :y="goalY - 4"
            text-anchor="end"
            class="line-chart__goal-label"
          >
            {{ formatValue(goal) }}
          </text>
          <text
            v-if="todayX != null"
            :x="todayX + 4"
            :y="padding.top + 10"
            text-anchor="start"
            class="line-chart__label"
          >
            {{ t("common.today") }}
          </text>

          <text :x="padding.left" :y="12" class="line-chart__label">{{ formatValue(scale.yMax) }}</text>
          <text :x="padding.left" :y="height - padding.bottom + 12" class="line-chart__label">
            {{ formatValue(scale.yMin) }}
          </text>
          <text
            v-for="mark in xTickMarks"
            :key="mark.t"
            :x="mark.x"
            :y="height - 6"
            :text-anchor="mark.anchor"
            class="line-chart__label"
          >
            {{ mark.label }}
          </text>
        </template>

        <template v-if="interactive && tooltip">
          <line
            :x1="tooltip.x"
            :x2="tooltip.x"
            :y1="padding.top"
            :y2="height - padding.bottom"
            class="line-chart__hairline"
          />
          <circle :cx="tooltip.x" :cy="tooltip.y" r="4" fill="var(--color-accent)" />
        </template>
      </template>
      <text v-else-if="!compact" :x="width / 2" :y="height / 2" text-anchor="middle" class="line-chart__empty">
        {{ $t("progress.notEnoughData") }}
      </text>
    </svg>

    <div
      v-if="interactive && tooltip"
      ref="tooltipRef"
      class="line-chart__tooltip"
      :style="{ left: `${tooltipLeft}px` }"
    >
      {{ tooltip.label }}
    </div>
  </div>
</template>

<style scoped>
.line-chart-wrapper {
  position: relative;
}

.line-chart-wrapper--compact {
  display: inline-block;
  width: 80px;
}

.line-chart-wrapper--full {
  display: block;
  width: 100%;
}

.line-chart--interactive {
  touch-action: pan-y;
}

.line-chart__label {
  font-size: 11px;
  fill: var(--color-text-muted);
}

.line-chart__goal-label {
  font-size: 11px;
  fill: var(--color-text);
  font-weight: 600;
}

.line-chart__gridline {
  stroke: var(--color-border);
  stroke-width: 1;
}

.line-chart__today-line {
  stroke: var(--color-text-muted);
  stroke-width: 1;
  stroke-dasharray: 2 2;
}

.line-chart__goal-line {
  stroke: var(--color-text-muted);
  stroke-width: 1.5;
  stroke-dasharray: 3 2;
}

.line-chart__hairline {
  stroke: var(--color-text-muted);
  stroke-width: 1;
}

.line-chart__empty {
  font-size: 12px;
  fill: var(--color-text-muted);
}

.line-chart__tooltip {
  position: absolute;
  top: 0;
  transform: translate(-50%, calc(-100% - 6px));
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  padding: 2px 6px;
  font-size: 11px;
  color: var(--color-text);
  white-space: nowrap;
  pointer-events: none;
  z-index: 2;
}
</style>
