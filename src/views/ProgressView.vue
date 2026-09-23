<script setup>
import { ref, onMounted, computed } from "vue";
import { useEquipmentStore } from "../stores/equipment.js";
import { useTrainingLogStore } from "../stores/trainingLog.js";
import { EXERCISES } from "../data/exercises.js";
import {
  getPersonalRecords,
  getWeeklySetCounts,
  calculateAdherence,
  getE1RMTrendPoints,
  getExerciseTrendSlopePerWeek,
} from "../domain/progress.js";
import { trendConfidence, bmi } from "../domain/metrics.js";
import { getRollingAverage, getBodyMeasurementTrendPoints } from "../domain/bodyData.js";
import { detectPlateau } from "../domain/benchmark.js";
import { useProfileStore } from "../stores/profile.js";
import LineChart from "../components/charts/LineChart.vue";
import BarChart from "../components/charts/BarChart.vue";
import LoadingSpinner from "../components/LoadingSpinner.vue";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PILL, PILL_ACTIVE } from "@/lib/pillClasses.js";

const equipmentStore = useEquipmentStore();
const profileStore = useProfileStore();
const trainingLog = useTrainingLogStore();
const loading = ref(true);

// Rohdaten, einmal geladen - alle Zeitraum-Filterung passiert client-seitig in den computed
// properties unten (Mockup-Brief 2026-08-28, Batch 8 Punkt 1).
const rawSetLogs = ref([]);
const rawMeasurements = ref([]);
const sessions = ref([]);
const benchmarks = ref([]);

// Zeitraum-Tabs, jeweils relativ zu "jetzt". `days: null` (Alle) filtert nicht nach unten.
const RANGES = [
  { key: "7d", days: 7 },
  { key: "4w", days: 28 },
  { key: "3m", days: 90 },
  { key: "12m", days: 365 },
  { key: "all", days: null },
];
const selectedRange = ref("3m");

const rangeBounds = computed(() => {
  const range = RANGES.find((r) => r.key === selectedRange.value);
  const toDate = new Date();
  const fromDate = range.days != null ? new Date(toDate.getTime() - range.days * 24 * 60 * 60 * 1000) : null;
  return { fromDate, toDate };
});

// Batch 8 Punkt 1: getWeeklySetCounts/getE1RMTrendPoints/getBodyMeasurementTrendPoints nehmen
// selbst keinen Zeitraum entgegen - hier werden stattdessen die Eingabe-Arrays vorher auf den
// gewählten Zeitraum eingeschränkt, ohne die Domain-Funktionen anzufassen.
function withinRange(dateValue) {
  const t = new Date(dateValue).getTime();
  const { fromDate, toDate } = rangeBounds.value;
  return (fromDate == null || t >= fromDate.getTime()) && t <= toDate.getTime();
}

const filteredSetLogs = computed(() => rawSetLogs.value.filter((log) => withinRange(log.timestamp)));
const filteredMeasurements = computed(() => rawMeasurements.value.filter((m) => withinRange(m.date)));

onMounted(async () => {
  try {
    await equipmentStore.load();
    await profileStore.load();
    await trainingLog.load();

    rawSetLogs.value = trainingLog.setLogs;
    sessions.value = trainingLog.sessions;
    benchmarks.value = trainingLog.benchmarks;
    rawMeasurements.value = trainingLog.bodyMeasurements;
  } finally {
    loading.value = false;
  }
});

// Batch 8 Punkt 4: "Persönliche Bestleistungen" bleiben inhaltlich wie bisher (ganze Historie,
// nicht auf den gewählten Zeitraum eingeschränkt), nur optisch als Karten statt als Liste.
const personalRecords = computed(() => getPersonalRecords(rawSetLogs.value));
const exercisesWithRecords = computed(() => EXERCISES.filter((e) => personalRecords.value[e.id]));

const weeklySetCounts = computed(() => getWeeklySetCounts(filteredSetLogs.value));
const weeklyVolume = computed(() => weeklySetCounts.value.map((w) => ({ label: w.week.slice(6), value: w.sets })));
const weeklyVolumeDelta = computed(() =>
  weeklySetCounts.value.length >= 2 ? weeklySetCounts.value.at(-1).sets - weeklySetCounts.value.at(-2).sets : null,
);

const firstBenchmarkDate = computed(() => benchmarks.value.map((b) => b.date).sort()[0] ?? null);

// §58: Adherence bleibt seit dem Baseline-Test verankert - der gewählte Zeitraum darf den Start
// nur nach vorn (näher an heute) verschieben, nie vor die Baseline zurück.
const adherence = computed(() => {
  if (!firstBenchmarkDate.value) return null;
  const { fromDate, toDate } = rangeBounds.value;
  const baselineFrom = new Date(firstBenchmarkDate.value);
  const effectiveFrom = fromDate && fromDate > baselineFrom ? fromDate : baselineFrom;
  return calculateAdherence(sessions.value, equipmentStore.data, { fromDate: effectiveFrom, toDate });
});

const adherencePercent = computed(() => (adherence.value != null ? Math.round(adherence.value * 100) : null));

const exerciseTrends = computed(() => {
  const now = new Date();
  return EXERCISES.filter((e) => e.progression_type === "load")
    .map((exercise) => {
      const points = getE1RMTrendPoints(filteredSetLogs.value, exercise.id);
      if (points.length === 0) return null;
      return {
        exercise,
        points,
        confidence: trendConfidence(points.length),
        slope: getExerciseTrendSlopePerWeek(points),
        plateau: detectPlateau({ e1rmPoints: points, adherenceRatio: adherence.value, now }),
        // Batch 8 Punkt 3: roher Delta (letzter minus vorheriger Messpunkt) fuer die LOW-Konfidenz-Badge.
        rawDelta: points.length >= 2 ? points.at(-1).value - points.at(-2).value : null,
      };
    })
    .filter(Boolean);
});

// Batch 8 Punkt 3 (README §50/§52): bei "7 Tage" + LOW-Konfidenz ist eine Regressionslinie/Steigung
// irrefuehrend - die Karte zeigt dann nur den rohen Delta-Wert + ein sichtbares Badge.
function showLowConfidenceBadge(entry) {
  return selectedRange.value === "7d" && entry.confidence === "LOW";
}

const weightPoints = computed(() => getBodyMeasurementTrendPoints(filteredMeasurements.value, "body_mass_kg", 7));
const bodyFatPoints = computed(() => getBodyMeasurementTrendPoints(filteredMeasurements.value, "body_fat_percent", 7));
const waterPoints = computed(() => getBodyMeasurementTrendPoints(filteredMeasurements.value, "water_percent", 7));
const weightDelta = computed(() =>
  weightPoints.value.length >= 2 ? weightPoints.value.at(-1).value - weightPoints.value[0].value : null,
);

const latestMeasurement = computed(
  () => [...filteredMeasurements.value].sort((a, b) => b.date.localeCompare(a.date))[0] ?? null,
);
const currentBmi = computed(() =>
  latestMeasurement.value && profileStore.data?.height_cm
    ? bmi(latestMeasurement.value.body_mass_kg, profileStore.data.height_cm).toFixed(1)
    : null,
);
const currentRollingAverage = computed(() =>
  latestMeasurement.value
    ? (getRollingAverage(filteredMeasurements.value, latestMeasurement.value.date, 7)?.toFixed(1) ?? null)
    : null,
);

function confidenceKey(confidence) {
  return `progress.trend.confidence${confidence.charAt(0)}${confidence.slice(1).toLowerCase()}`;
}
</script>

<template>
  <h1>{{ $t("nav.progress") }}</h1>

  <Tabs :model-value="selectedRange" @update:model-value="(v) => (selectedRange = v)">
    <TabsList class="range-tabs h-auto justify-start gap-2 rounded-none bg-transparent p-0" :aria-label="$t('progress.range.label')">
      <TabsTrigger
        v-for="range in RANGES"
        :key="range.key"
        :value="range.key"
        :class="[PILL, selectedRange === range.key && PILL_ACTIVE]"
      >
        {{ $t(`progress.range.${range.key}`) }}
      </TabsTrigger>
    </TabsList>
  </Tabs>

  <LoadingSpinner v-if="loading" />

  <div v-if="!loading" class="kpi-grid">
    <article class="kpi-card rounded-xl border bg-card text-card-foreground shadow">
      <h2>{{ $t("progress.adherence.title") }}</h2>
      <p v-if="adherencePercent != null" class="metric-value kpi-card__value">{{ adherencePercent }}%</p>
      <p v-else class="kpi-card__empty">{{ $t("progress.adherence.noData") }}</p>
    </article>

    <article class="kpi-card rounded-xl border bg-card text-card-foreground shadow">
      <h2>{{ $t("progress.volume.title") }}</h2>
      <BarChart :bars="weeklyVolume" />
      <p v-if="weeklyVolumeDelta !== null" class="kpi-card__delta">
        <span class="metric-value" :class="{ 'kpi-card__delta-value--up': weeklyVolumeDelta > 0 }">
          {{ weeklyVolumeDelta >= 0 ? "+" : "" }}{{ weeklyVolumeDelta }}
        </span>
        {{ $t("progress.volume.delta") }}
      </p>
    </article>

    <article v-for="exercise in exercisesWithRecords" :key="`pr-${exercise.id}`" class="kpi-card rounded-xl border bg-card text-card-foreground shadow">
      <h2>{{ $t(`exercises.${exercise.id}.name`) }}</h2>
      <p class="kpi-card__label">{{ $t("progress.records.title") }}</p>
      <ul>
        <li v-if="personalRecords[exercise.id].maxLoadKg != null">
          {{ $t("progress.records.maxLoad", { value: personalRecords[exercise.id].maxLoadKg }) }}
        </li>
        <li v-if="personalRecords[exercise.id].maxE1RM != null">
          {{ $t("progress.records.maxE1rm", { value: personalRecords[exercise.id].maxE1RM.toFixed(1) }) }}
        </li>
        <li>{{ $t("progress.records.maxReps", { value: personalRecords[exercise.id].maxReps }) }}</li>
      </ul>
    </article>

    <article v-if="weightPoints.length > 0" class="kpi-card rounded-xl border bg-card text-card-foreground shadow">
      <h2>{{ $t("progress.body.weight") }}</h2>
      <LineChart :points="weightPoints" :format-value="(v) => v.toFixed(1)" />
      <p v-if="weightDelta !== null" class="kpi-card__delta">
        <span class="metric-value">{{ weightDelta >= 0 ? "+" : "" }}{{ weightDelta.toFixed(1) }} kg</span>
      </p>
      <p v-if="currentBmi">{{ $t("progress.body.bmi", { value: currentBmi }) }}</p>
      <p v-if="currentRollingAverage">{{ $t("progress.body.rollingAverage", { value: currentRollingAverage }) }}</p>
    </article>
    <article v-else class="kpi-card rounded-xl border bg-card text-card-foreground shadow">
      <h2>{{ $t("progress.body.weight") }}</h2>
      <p class="kpi-card__empty">{{ $t("progress.body.noData") }}</p>
    </article>

    <article v-if="bodyFatPoints.length > 0" class="kpi-card rounded-xl border bg-card text-card-foreground shadow">
      <h2>{{ $t("progress.body.bodyFat") }}</h2>
      <LineChart :points="bodyFatPoints" :format-value="(v) => v.toFixed(1)" />
    </article>

    <article v-if="waterPoints.length > 0" class="kpi-card rounded-xl border bg-card text-card-foreground shadow">
      <h2>{{ $t("progress.body.water") }}</h2>
      <LineChart :points="waterPoints" :format-value="(v) => v.toFixed(1)" />
    </article>

    <article v-for="entry in exerciseTrends" :key="entry.exercise.id" class="kpi-card rounded-xl border bg-card text-card-foreground shadow">
      <h2>{{ $t(`exercises.${entry.exercise.id}.name`) }}</h2>
      <p class="kpi-card__label">{{ $t("progress.trend.title") }}</p>

      <template v-if="showLowConfidenceBadge(entry)">
        <span class="kpi-card__badge">{{ $t("progress.trend.lowConfidenceBadge") }}</span>
        <p v-if="entry.rawDelta != null" class="kpi-card__delta">
          <span class="metric-value">{{ entry.rawDelta >= 0 ? "+" : "" }}{{ entry.rawDelta.toFixed(1) }} kg</span>
          {{ $t("progress.trend.rawDeltaLabel") }}
        </p>
      </template>
      <template v-else>
        <LineChart :points="entry.points" :format-value="(v) => v.toFixed(1)" />
        <p>{{ $t(confidenceKey(entry.confidence)) }}</p>
        <p v-if="entry.slope != null">
          {{ $t("progress.trend.slope", { sign: entry.slope >= 0 ? "+" : "", value: entry.slope.toFixed(2) }) }}
        </p>
      </template>

      <div v-if="entry.plateau" class="advisory">
        <strong>{{ $t("benchmark.plateau.title") }}</strong>
        <p>{{ $t("benchmark.plateau.text") }}</p>
      </div>
    </article>
  </div>
</template>

<style scoped>
.range-tabs {
  display: flex;
  gap: var(--space-2);
  overflow-x: auto;
  scroll-snap-type: x proximity;
  padding-bottom: var(--space-2);
  margin-bottom: var(--space-3);
}

.kpi-grid {
  display: grid;
  grid-template-columns: 1fr;
  align-items: start;
  gap: var(--space-4);
}

@media (min-width: 640px) {
  .kpi-grid {
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  }
}

.kpi-card {
  padding: var(--space-4);
}

.kpi-card__value {
  font-size: var(--font-size-2xl);
}

.kpi-card__label {
  margin: 0 0 var(--space-2);
  font-size: var(--font-size-xs);
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.kpi-card__empty {
  color: var(--color-text-muted);
}

.kpi-card__delta {
  margin: var(--space-2) 0 0;
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

.kpi-card__delta-value--up {
  color: var(--color-accent);
}

.kpi-card__badge {
  display: inline-block;
  padding: 2px var(--space-2);
  border-radius: var(--radius-pill);
  background: var(--color-warning-bg);
  border: 1px solid var(--color-warning-border);
  color: var(--color-warning);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
}

.advisory {
  margin-top: var(--space-2);
  padding: var(--space-3);
  border-radius: var(--radius);
  background: var(--color-surface);
  border: 1px solid var(--color-accent);
}
</style>
