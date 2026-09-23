<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { Info } from "@lucide/vue";
import LineChart from "./LineChart.vue";
import { Badge } from "@/components/ui/badge";
import { formatDelta, formatRatePerWeek } from "@/lib/format.js";
import { FORECAST_HORIZON_WEEKS } from "../../domain/forecast.js";

// App-Composite (§3.5/§4.3 "Prognose & Ziele"): Kopf (Titel + aktueller Wert + Steigungs-Chip) +
// `LineChart` im Prognose-Modus (Verlauf, Band, Ziellinie, Meilensteine, "Heute"-Trennlinie,
// interaktiver Tooltip) + Konfidenz-Fußzeile. Zeichnet nie über den 12-Wochen-Horizont hinaus
// (README §51/§107, Design §92 "nicht anzeigen: Einzelwert jenseits 12 Wochen") - die x-Domäne wird
// unabhängig von der Länge von `forecast` auf genau `FORECAST_HORIZON_WEEKS` fixiert.
const props = defineProps({
  title: { type: String, required: true },
  current: { type: [String, Number], required: true },
  unit: { type: String, default: "" },
  ratePerWeek: { type: Number, required: true },
  confidence: { type: String, default: "LOW" }, // "LOW" | "MEDIUM" | "HIGH"
  pointCount: { type: Number, default: 0 },
  history: { type: Array, default: () => [] }, // [{ t, value }]
  forecast: { type: Array, default: () => [] }, // [{ t, value, lower, upper, weeksAhead }]
  goal: { type: Number, default: null },
  milestones: { type: Array, default: () => [] }, // [{ t, value, label }]
  locale: { type: String, required: true },
  ariaLabel: { type: String, default: null },
});

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const { t } = useI18n();

// lib/format.js formatRatePerWeek: "kg/Wo" (de) bzw. "kg/wk" (en), ohne Basiseinheit nur "/Wo".
const rateLabel = computed(() => formatRatePerWeek(props.ratePerWeek, props.locale, props.unit ?? ""));

const confidenceKey = computed(() => {
  const key = (props.confidence ?? "").toLowerCase();
  return ["low", "medium", "high"].includes(key) ? key : "low";
});

const isLowConfidence = computed(() => confidenceKey.value === "low");

// Review fix round 1 #2: `role="img"` needs an accessible name - a caller that doesn't supply one
// gets a synthesized summary sentence instead of a silent/empty aria-label. The delta here omits
// the "/Wo" rate suffix (unlike `rateLabel` above) because the sentence already says "pro Woche".
const ariaDelta = computed(() => formatDelta(props.ratePerWeek, props.locale, props.unit));

const effectiveAriaLabel = computed(
  () =>
    props.ariaLabel ??
    t("chart.ariaSummary", {
      title: props.title,
      current: props.current,
      unit: props.unit,
      delta: ariaDelta.value,
      confidence: t(`chart.confidenceWord.${confidenceKey.value}`),
    }),
);

// §51/§107: das Band bei niedriger Konfidenz dezenter zeichnen (0.08 statt 0.14 Deckkraft) - es
// drückt dieselbe Unsicherheit aus, die die Fußzeile schon in Worten sagt.
const bandOpacity = computed(() => (isLowConfidence.value ? 0.08 : 0.14));

// Achsen-/Ziel-/Tooltip-Werte locale-korrekt ("79,5" statt "79.5") - LineChart's Default ist toFixed(1).
const valueFormatter = computed(() => new Intl.NumberFormat(props.locale, { maximumFractionDigits: 1 }));
function formatValue(v) {
  return valueFormatter.value.format(v);
}

const todayT = computed(() => props.forecast[0]?.t ?? Date.now());

// Feste 12-Wochen-x-Domäne (Design §3.5/§4.3): unabhängig von der Historienlänge oder einer
// (fehlerhaft) längeren `forecast`-Serie wird nie über den Horizont hinaus gezeichnet.
const xDomain = computed(() => [
  props.history[0]?.t ?? todayT.value,
  todayT.value + FORECAST_HORIZON_WEEKS * WEEK_MS,
]);
</script>

<template>
  <div class="forecast-chart">
    <div class="forecast-chart__header">
      <div class="forecast-chart__title-row">
        <span class="metric-label">{{ title }}</span>
      </div>
      <div class="forecast-chart__value-row">
        <span class="metric-value text-xl leading-tight">
          {{ current }}<span v-if="unit" class="forecast-chart__unit">{{ unit }}</span>
        </span>
        <Badge variant="secondary">{{ rateLabel }}</Badge>
      </div>
    </div>

    <LineChart
      interactive
      :points="history"
      :projection="forecast"
      :today-t="todayT"
      :goal="goal"
      :milestones="milestones"
      :x-domain="xDomain"
      :band-opacity="bandOpacity"
      :format-value="formatValue"
      :aria-label="effectiveAriaLabel"
    />

    <div class="forecast-chart__footer">
      <span>{{ t(`chart.confidence.${confidenceKey}`) }}</span>
      <span>{{ t("chart.points", { n: pointCount }) }}</span>
      <span v-if="isLowConfidence" class="forecast-chart__low-confidence">
        <Info class="h-3.5 w-3.5" aria-hidden="true" />
        {{ t("chart.lowConfidence") }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.forecast-chart {
  display: flex;
  flex-direction: column;
  gap: var(--space-2, 0.5rem);
}

.forecast-chart__header {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.forecast-chart__value-row {
  display: flex;
  align-items: baseline;
  gap: var(--space-2, 0.5rem);
}

.forecast-chart__unit {
  margin-left: 0.25rem;
  font-size: var(--font-size-base);
  font-weight: 400;
  color: var(--color-text-muted);
}

.forecast-chart__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  font-size: var(--font-size-xs);
  color: var(--color-text-muted);
}

.forecast-chart__low-confidence {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  color: var(--color-warning);
}
</style>
