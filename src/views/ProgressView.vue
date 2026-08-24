<script setup>
import { ref, onMounted, computed } from "vue";
import { getAll } from "../db/index.js";
import { useEquipmentStore } from "../stores/equipment.js";
import { EXERCISES } from "../data/exercises.js";
import { getPersonalRecords, getWeeklySetCounts, calculateAdherence, getE1RMTrendPoints } from "../domain/progress.js";
import { linearTrend, trendConfidence, bmi } from "../domain/metrics.js";
import { getRollingAverage, getBodyMeasurementTrendPoints } from "../domain/bodyData.js";
import { detectPlateau, detectDeloadNeeded } from "../domain/benchmark.js";
import { useProfileStore } from "../stores/profile.js";
import LineChart from "../components/charts/LineChart.vue";
import BarChart from "../components/charts/BarChart.vue";

const MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;

const equipmentStore = useEquipmentStore();
const profileStore = useProfileStore();
const loading = ref(true);

const setLogs = ref([]);
const personalRecords = ref({});
const weeklyVolume = ref([]);
const adherence = ref(null);
const exerciseTrends = ref([]);
const weightPoints = ref([]);
const bodyFatPoints = ref([]);
const waterPoints = ref([]);
const currentBmi = ref(null);
const currentRollingAverage = ref(null);

onMounted(async () => {
  await equipmentStore.load();
  await profileStore.load();

  setLogs.value = await getAll("setLogs");
  const sessions = await getAll("sessions");
  const benchmarks = await getAll("benchmarks");
  const measurements = await getAll("bodyMeasurements");
  const recoveryLogs = await getAll("recoveryLogs");

  weightPoints.value = getBodyMeasurementTrendPoints(measurements, "body_mass_kg", 7);
  bodyFatPoints.value = getBodyMeasurementTrendPoints(measurements, "body_fat_percent", 7);
  waterPoints.value = getBodyMeasurementTrendPoints(measurements, "water_percent", 7);

  const latestMeasurement = [...measurements].sort((a, b) => b.date.localeCompare(a.date))[0];
  if (latestMeasurement && profileStore.data?.height_cm) {
    currentBmi.value = bmi(latestMeasurement.body_mass_kg, profileStore.data.height_cm).toFixed(1);
    currentRollingAverage.value = getRollingAverage(measurements, latestMeasurement.date, 7)?.toFixed(1) ?? null;
  }

  personalRecords.value = getPersonalRecords(setLogs.value);
  weeklyVolume.value = getWeeklySetCounts(setLogs.value).map((w) => ({ label: w.week.slice(6), value: w.sets }));

  const firstBenchmarkDate = benchmarks.map((b) => b.date).sort()[0];
  if (firstBenchmarkDate) {
    adherence.value = calculateAdherence(sessions, equipmentStore.data, {
      fromDate: new Date(firstBenchmarkDate),
      toDate: new Date(),
    });
  }

  const now = new Date();
  exerciseTrends.value = EXERCISES.filter((e) => e.progression_type === "load")
    .map((exercise) => {
      const points = getE1RMTrendPoints(setLogs.value, exercise.id);
      if (points.length === 0) return null;
      const trend = points.length >= 2 ? linearTrend(points) : null;
      // linearTrend() rechnet mit rohen Epoch-ms als x-Achse -> Slope ist "kg pro ms".
      // Für eine lesbare Anzeige auf "kg pro Woche" hochrechnen (§92).
      const slopePerWeek = trend ? trend.slope * MS_PER_WEEK : null;
      return {
        exercise,
        points,
        confidence: trendConfidence(points.length),
        slope: slopePerWeek,
        plateau: detectPlateau({ e1rmPoints: points, adherenceRatio: adherence.value, now }),
        deload: detectDeloadNeeded({ e1rmPoints: points, recoveryLogs }),
      };
    })
    .filter(Boolean);

  loading.value = false;
});

const adherencePercent = computed(() =>
  adherence.value != null ? Math.round(adherence.value * 100) : null,
);

function confidenceKey(confidence) {
  return `progress.trend.confidence${confidence.charAt(0)}${confidence.slice(1).toLowerCase()}`;
}
</script>

<template>
  <h1>{{ $t("nav.progress") }}</h1>

  <template v-if="!loading">
    <section>
      <h2>{{ $t("progress.adherence.title") }}</h2>
      <p v-if="adherencePercent != null">{{ adherencePercent }}%</p>
      <p v-else>{{ $t("progress.adherence.noData") }}</p>
    </section>

    <section>
      <h2>{{ $t("progress.volume.title") }}</h2>
      <BarChart :bars="weeklyVolume" />
    </section>

    <section>
      <h2>{{ $t("progress.records.title") }}</h2>
      <div v-for="exercise in EXERCISES" :key="exercise.id">
        <template v-if="personalRecords[exercise.id]">
          <h3>{{ $t(`exercises.${exercise.id}.name`) }}</h3>
          <ul>
            <li v-if="personalRecords[exercise.id].maxLoadKg != null">
              {{ $t("progress.records.maxLoad", { value: personalRecords[exercise.id].maxLoadKg }) }}
            </li>
            <li v-if="personalRecords[exercise.id].maxE1RM != null">
              {{ $t("progress.records.maxE1rm", { value: personalRecords[exercise.id].maxE1RM.toFixed(1) }) }}
            </li>
            <li>{{ $t("progress.records.maxReps", { value: personalRecords[exercise.id].maxReps }) }}</li>
          </ul>
        </template>
      </div>
    </section>

    <section>
      <h2>{{ $t("progress.body.title") }}</h2>
      <template v-if="weightPoints.length > 0">
        <h3>{{ $t("progress.body.weight") }}</h3>
        <LineChart :points="weightPoints" :format-value="(v) => v.toFixed(1)" />
        <p v-if="currentBmi">{{ $t("progress.body.bmi", { value: currentBmi }) }}</p>
        <p v-if="currentRollingAverage">{{ $t("progress.body.rollingAverage", { value: currentRollingAverage }) }}</p>
      </template>
      <p v-else>{{ $t("progress.body.noData") }}</p>

      <template v-if="bodyFatPoints.length > 0">
        <h3>{{ $t("progress.body.bodyFat") }}</h3>
        <LineChart :points="bodyFatPoints" :format-value="(v) => v.toFixed(1)" />
      </template>

      <template v-if="waterPoints.length > 0">
        <h3>{{ $t("progress.body.water") }}</h3>
        <LineChart :points="waterPoints" :format-value="(v) => v.toFixed(1)" />
      </template>
    </section>

    <section>
      <h2>{{ $t("progress.trend.title") }}</h2>
      <div v-for="entry in exerciseTrends" :key="entry.exercise.id">
        <h3>{{ $t(`exercises.${entry.exercise.id}.name`) }}</h3>
        <LineChart :points="entry.points" :format-value="(v) => v.toFixed(1)" />
        <p>{{ $t(confidenceKey(entry.confidence)) }}</p>
        <p v-if="entry.slope != null">
          {{ $t("progress.trend.slope", { sign: entry.slope >= 0 ? "+" : "", value: entry.slope.toFixed(2) }) }}
        </p>
        <div v-if="entry.deload" class="advisory advisory--deload">
          <strong>{{ $t("benchmark.deload.title") }}</strong>
          <p>{{ $t("benchmark.deload.text") }}</p>
        </div>
        <div v-else-if="entry.plateau" class="advisory">
          <strong>{{ $t("benchmark.plateau.title") }}</strong>
          <p>{{ $t("benchmark.plateau.text") }}</p>
        </div>
      </div>
    </section>
  </template>
</template>

<style scoped>
section {
  margin-bottom: var(--space-6);
}

.advisory {
  padding: var(--space-3);
  border-radius: var(--radius);
  background: var(--color-surface);
  border: 1px solid var(--color-accent);
}

.advisory--deload {
  border-color: var(--color-danger);
}
</style>
