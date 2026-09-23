<script setup>
// Spec Phase 4 §4.3 "Verlauf": EINE Karte je Übung (statt der alten zwei getrennten
// Rekord-/Trend-Karten), mit Tabs "Maximum" (nur Lastübungen) / "Wiederholungen" / "Bestwerte".
// `setLogs` ist bereits auf den gewählten Zeitraum eingeschränkt (Maximum/Wiederholungen-Charts
// folgen dem Zeitraum-Toggle); `allSetLogs` ist die ganze Historie, unverändert seit Batch 8 Punkt 4
// ("Persönliche Bestleistungen bleiben inhaltlich wie bisher, nicht auf den gewählten Zeitraum
// eingeschränkt") - die Karte existiert überhaupt nur, wenn `allSetLogs` mindestens einen gültigen
// Satz dieser Übung enthält (HistoryTab filtert das vorher).
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  getE1RMTotalTrendPoints,
  getExerciseTrendSlopePerWeek,
  getPersonalRecords,
} from "../../domain/progress.js";
import { trendConfidence, e1rmApplies, e1rmTotalFactor } from "../../domain/metrics.js";
import { isValidSet, resolveCurrentVariation } from "../../domain/progression.js";
import { formatDate, formatDecimal, formatKg, formatRatePerWeek } from "@/lib/format.js";
import LineChart from "../charts/LineChart.vue";
import EmptyState from "../EmptyState.vue";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";

const props = defineProps({
  exercise: { type: Object, required: true },
  setLogs: { type: Array, required: true }, // bereits auf den gewählten Zeitraum eingeschränkt
  allSetLogs: { type: Array, required: true }, // ganze Historie (für "Bestwerte")
});

const { t, locale } = useI18n();

// §37/§41: "Maximum" nur für load_mode external_each_hand/external_total (metrics.KG_LOAD_MODES,
// e1rmApplies) - dieselbe Gesamtlast-Basis wie Prognose und Athletenmodell (getE1RMTotalTrendPoints:
// ×2 nur bei external_each_hand).
const isLoadExercise = computed(() => e1rmApplies(props.exercise));

const exerciseName = computed(() => t(`exercises.${props.exercise.id}.name`));

function dateFromStr(dateStr) {
  return new Date(`${dateStr}T00:00:00`);
}

// ---- Maximum (nur Lastübungen) -----------------------------------------------------------------

const maxPoints = computed(() => {
  if (!isLoadExercise.value) return [];
  return getE1RMTotalTrendPoints(props.setLogs, props.exercise);
});
const maxSlope = computed(() => getExerciseTrendSlopePerWeek(maxPoints.value));
const maxConfidence = computed(() => trendConfidence(maxPoints.value.length));
const maxCurrentText = computed(() =>
  maxPoints.value.length > 0 ? formatKg(maxPoints.value.at(-1).value, locale.value) : "—",
);
const maxAriaLabel = computed(() =>
  maxPoints.value.length === 0
    ? null
    : t("progress.history.chartAria.max", {
        exercise: exerciseName.value,
        value: maxCurrentText.value,
        confidence: t(`chart.confidenceWord.${maxConfidence.value.toLowerCase()}`),
      }),
);

// ---- Wiederholungen (beste Wdh. je Einheit an der aktuellen Variante) -------------------------

// §31: "aktuelle Variante" ist immer über die GANZE Historie bestimmt (wie TodayView/strengthState.js),
// nicht über den gewählten Zeitraum - sonst würde "7 Tage" ohne Training dieser Übung fälschlich auf
// die allererste Variante zurückfallen. Erst innerhalb der so bestimmten Variante filtert der Chart
// unten wieder auf `props.setLogs` (den gewählten Zeitraum).
const logsOfExercise = computed(() => props.allSetLogs.filter((log) => log.exercise_id === props.exercise.id));
const currentVariation = computed(() => resolveCurrentVariation(props.exercise, logsOfExercise.value));

const repsPoints = computed(() => {
  const bySession = new Map();
  for (const log of props.setLogs) {
    if (log.exercise_id !== props.exercise.id) continue;
    if (log.variation_id !== currentVariation.value.id) continue;
    if (!isValidSet({ technique: log.technique_score, pain: log.pain_score })) continue;
    const key = log.session_id ?? log.timestamp;
    const timeMs = new Date(log.timestamp).getTime();
    const existing = bySession.get(key);
    if (!existing || log.reps > existing.value) {
      bySession.set(key, { t: timeMs, value: log.reps });
    }
  }
  return [...bySession.values()].sort((a, b) => a.t - b.t);
});
const repsAriaLabel = computed(() =>
  repsPoints.value.length === 0 ? null : t("progress.history.chartAria.reps", { exercise: exerciseName.value }),
);

// ---- Bestwerte (ganze Historie) -----------------------------------------------------------------

const records = computed(() => getPersonalRecords(props.allSetLogs)[props.exercise.id] ?? null);
// "Höchstes Gewicht" is the raw per-implement weight (unlike the doubled "Bestes geschätztes
// Maximum" above it) - for external_each_hand exercises that's per dumbbell, not the total of
// both, so the label says so explicitly instead of implying a total (fix round 1 finding 3).
const maxWeightLabelKey = computed(() =>
  props.exercise.load_mode === "external_each_hand"
    ? "progress.history.bestValues.maxWeightPerHand"
    : "progress.history.bestValues.maxWeight",
);

// §37: "beide Hanteln" nur bei external_each_hand (Goblet Squat = eine Hantel).
const maxTitleKey = computed(() =>
  props.exercise.load_mode === "external_each_hand" ? "progress.history.maxTitleBothHands" : "progress.history.maxTitle",
);

const defaultTab = computed(() => (isLoadExercise.value ? "max" : "reps"));
</script>

<template>
  <Card>
    <CardContent class="flex flex-col gap-3 p-4">
      <h3 class="text-base font-semibold">{{ exerciseName }}</h3>

      <Tabs :default-value="defaultTab">
        <TabsList variant="pills" class="flex-wrap gap-y-2">
          <TabsTrigger v-if="isLoadExercise" value="max">{{ $t("progress.history.tabs.max") }}</TabsTrigger>
          <TabsTrigger value="reps">{{ $t("progress.history.tabs.reps") }}</TabsTrigger>
          <TabsTrigger value="best">{{ $t("progress.history.tabs.best") }}</TabsTrigger>
        </TabsList>

        <TabsContent v-if="isLoadExercise" value="max" class="flex flex-col gap-2">
          <div class="flex items-baseline justify-between gap-2">
            <div class="flex flex-col">
              <span class="metric-label">{{ $t(maxTitleKey) }}</span>
              <span class="metric-value text-xl">{{ maxCurrentText }}</span>
            </div>
            <Badge v-if="maxSlope != null" variant="secondary">{{ formatRatePerWeek(maxSlope, locale) }}</Badge>
          </div>
          <LineChart interactive :points="maxPoints" :format-value="(v) => formatDecimal(v, locale)" :aria-label="maxAriaLabel" />
          <Badge v-if="maxPoints.length > 0" variant="outline" class="self-start">
            {{ $t(`chart.confidence.${maxConfidence.toLowerCase()}`) }}
          </Badge>
        </TabsContent>

        <TabsContent value="reps" class="flex flex-col gap-2">
          <LineChart y-zero :points="repsPoints" :format-value="(v) => Math.round(v).toString()" :aria-label="repsAriaLabel" />
        </TabsContent>

        <TabsContent value="best" class="flex flex-col gap-1">
          <template v-if="records">
            <div v-if="records.maxLoadKg != null" class="flex items-center justify-between gap-2 py-1.5">
              <span class="text-sm text-muted-foreground">{{ $t(maxWeightLabelKey) }}</span>
              <span class="metric-value shrink-0 text-sm">
                {{ formatKg(records.maxLoadKg, locale) }} ·
                {{ formatDate(dateFromStr(records.maxLoadDate), locale, { style: "short" }) }}
              </span>
            </div>
            <div v-if="isLoadExercise && records.maxE1RM != null" class="flex items-center justify-between gap-2 py-1.5">
              <span class="text-sm text-muted-foreground">{{ $t("progress.history.bestValues.maxEstimate") }}</span>
              <span class="metric-value shrink-0 text-sm">
                {{ formatKg(records.maxE1RM * e1rmTotalFactor(exercise), locale) }} ·
                {{ formatDate(dateFromStr(records.maxE1RMDate), locale, { style: "short" }) }}
              </span>
            </div>
            <div class="flex items-center justify-between gap-2 py-1.5">
              <span class="text-sm text-muted-foreground">{{ $t("progress.history.bestValues.maxReps") }}</span>
              <span class="metric-value shrink-0 text-sm">
                {{ records.maxReps }} ·
                {{ formatDate(dateFromStr(records.maxRepsDate), locale, { style: "short" }) }}
              </span>
            </div>
          </template>
          <EmptyState v-else :title="$t('progress.notEnoughData')" />
        </TabsContent>
      </Tabs>
    </CardContent>
  </Card>
</template>
