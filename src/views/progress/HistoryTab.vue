<script setup>
// Spec Phase 4 §4.3 "Verlauf" (Rewrite): Zeitraum-ToggleGroup statt Pills; EINE Karte je Übung
// (ExerciseHistoryCard, Tabs Maximum/Wiederholungen/Bestwerte) statt der alten getrennten Rekord-
// und Trend-Karten; Körper-Karte mit Tabs Gewicht/Körperfett/Wasser; "Wochensätze"-Balkendiagramm
// mit Sheet "Nach Bewegungsmuster" (nur Muster mit §60-Zielwert). Die alte "Adherence"-Kachel und
// die "* kein README-Zielwert"-Fußnote sind ersatzlos entfallen (§3.1/§4.8 - Adherence lebt jetzt
// nur noch in Übersicht, Hard-Sets-Jargon ist getilgt).
import { ref, onMounted, computed } from "vue";
import { useI18n } from "vue-i18n";
import { ChevronRight } from "@lucide/vue";
import { formatDecimal } from "@/lib/format.js";
import { useEquipmentStore } from "../../stores/equipment.js";
import { useProfileStore } from "../../stores/profile.js";
import { useTrainingLogStore } from "../../stores/trainingLog.js";
import { useAthleteStore } from "../../stores/athlete.js";
import { EXERCISES } from "../../data/exercises.js";
import { getPersonalRecords, getWeeklySetCounts, WEEKLY_SET_TARGETS } from "../../domain/progress.js";
import { bmi } from "../../domain/metrics.js";
import { getRollingAverage, getBodyMeasurementTrendPoints } from "../../domain/bodyData.js";
import ExerciseHistoryCard from "../../components/progress/ExerciseHistoryCard.vue";
import EmptyState from "../../components/EmptyState.vue";
import LineChart from "../../components/charts/LineChart.vue";
import BarChart from "../../components/charts/BarChart.vue";
import StatTile from "../../components/StatTile.vue";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";

const { t, locale } = useI18n();
const equipmentStore = useEquipmentStore();
const profileStore = useProfileStore();
const trainingLog = useTrainingLogStore();
const athleteStore = useAthleteStore();
const loading = ref(true);

const rawSetLogs = ref([]);
const rawMeasurements = ref([]);

// Zeitraum-Filter, jeweils relativ zu "jetzt". `days: null` (Alle) filtert nicht nach unten.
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

function withinRange(dateValue) {
  const time = new Date(dateValue).getTime();
  const { fromDate, toDate } = rangeBounds.value;
  return (fromDate == null || time >= fromDate.getTime()) && time <= toDate.getTime();
}

const filteredSetLogs = computed(() => rawSetLogs.value.filter((log) => withinRange(log.timestamp)));
const filteredMeasurements = computed(() => rawMeasurements.value.filter((m) => withinRange(m.date)));

onMounted(async () => {
  try {
    await equipmentStore.load();
    await profileStore.load();
    await trainingLog.load();

    rawSetLogs.value = trainingLog.setLogs;
    rawMeasurements.value = trainingLog.bodyMeasurements;
  } finally {
    loading.value = false;
  }
});

// ---- Übungskarten (Batch 8 Punkt 4: eine Karte existiert, sobald irgendwann in der ganzen
// Historie mindestens ein gültiger Satz dieser Übung geloggt wurde - unabhängig vom Zeitraum-Toggle,
// der nur die Charts INNERHALB der Karte einschränkt) -----------------------------------------

const personalRecords = computed(() => getPersonalRecords(rawSetLogs.value));
const exercisesWithHistory = computed(() => EXERCISES.filter((e) => personalRecords.value[e.id]));

// ---- Körperdaten --------------------------------------------------------------------------------

const hasWeightData = computed(() => rawMeasurements.value.some((m) => m.body_mass_kg != null));
const hasFatData = computed(() => rawMeasurements.value.some((m) => m.body_fat_percent != null));
const hasWaterData = computed(() => rawMeasurements.value.some((m) => m.water_percent != null));
const hasAnyBodyData = computed(() => hasWeightData.value || hasFatData.value || hasWaterData.value);
const bodyTab = ref("weight");

const weightPoints = computed(() => getBodyMeasurementTrendPoints(filteredMeasurements.value, "body_mass_kg", 7));
const bodyFatPoints = computed(() => getBodyMeasurementTrendPoints(filteredMeasurements.value, "body_fat_percent", 7));
const waterPoints = computed(() => getBodyMeasurementTrendPoints(filteredMeasurements.value, "water_percent", 7));

const latestMeasurement = computed(
  () => [...filteredMeasurements.value].sort((a, b) => b.date.localeCompare(a.date))[0] ?? null,
);
const currentBmi = computed(() =>
  latestMeasurement.value && profileStore.data?.height_cm
    ? bmi(latestMeasurement.value.body_mass_kg, profileStore.data.height_cm)
    : null,
);
const currentRollingAverage = computed(() =>
  latestMeasurement.value
    ? getRollingAverage(filteredMeasurements.value, latestMeasurement.value.date, 7)
    : null,
);

// ---- Wochensätze ----------------------------------------------------------------------------

const weeklySetCounts = computed(() => getWeeklySetCounts(filteredSetLogs.value));
const weeklySetBars = computed(() =>
  weeklySetCounts.value.map((w) => ({
    label: t("progress.history.weekLabel", { n: Number(w.week.slice(6)) }),
    value: w.sets,
  })),
);

const weeklySetsSheetOpen = ref(false);
// Aktuelle Kalenderwoche nach Bewegungsmuster - dieselbe Quelle wie Übersicht/Athletenmodell
// (athlete.trainingStatus.weeklySets), gefiltert auf die 7 Muster mit §60-Zielwert (WEEKLY_SET_TARGETS).
const weeklySetsByPattern = computed(() =>
  athleteStore.profile.trainingStatus.weeklySets.filter((entry) => WEEKLY_SET_TARGETS[entry.pattern] != null),
);
</script>

<template>
  <div class="flex flex-col gap-5">
    <ToggleGroup
      type="single"
      class="justify-start"
      :aria-label="$t('progress.range.label')"
      :model-value="selectedRange"
      @update:model-value="(v) => v && (selectedRange = v)"
    >
      <ToggleGroupItem v-for="range in RANGES" :key="range.key" :value="range.key" variant="chip" size="sm">
        {{ $t(`progress.range.${range.key}`) }}
      </ToggleGroupItem>
    </ToggleGroup>

    <template v-if="loading">
      <Skeleton class="h-48 w-full rounded-xl" />
      <Skeleton class="h-48 w-full rounded-xl" />
      <span class="sr-only">{{ $t("common.loading") }}</span>
    </template>

    <template v-else>
      <ExerciseHistoryCard
        v-for="exercise in exercisesWithHistory"
        :key="exercise.id"
        :exercise="exercise"
        :set-logs="filteredSetLogs"
        :all-set-logs="rawSetLogs"
      />

      <Card>
        <CardContent class="flex flex-col gap-3 p-4">
          <h3 class="text-base font-semibold">{{ $t("progress.body.title") }}</h3>

          <EmptyState v-if="!hasAnyBodyData" :title="$t('progress.body.noData')" />
          <Tabs v-else :model-value="bodyTab" @update:model-value="(v) => (bodyTab = v)">
            <TabsList variant="pills">
              <TabsTrigger v-if="hasWeightData" value="weight">{{ $t("progress.history.body.tabs.weight") }}</TabsTrigger>
              <TabsTrigger v-if="hasFatData" value="fat">{{ $t("progress.history.body.tabs.bodyFat") }}</TabsTrigger>
              <TabsTrigger v-if="hasWaterData" value="water">{{ $t("progress.history.body.tabs.water") }}</TabsTrigger>
            </TabsList>

            <TabsContent v-if="hasWeightData" value="weight" class="flex flex-col gap-3">
              <LineChart :points="weightPoints" :format-value="(v) => formatDecimal(v, locale)" />
              <div class="grid grid-cols-2 gap-2">
                <StatTile :label="$t('progress.body.bmiLabel')" :value="currentBmi != null ? formatDecimal(currentBmi, locale) : '—'" />
                <StatTile
                  :label="$t('progress.body.rollingAverageLabel')"
                  :value="currentRollingAverage != null ? formatDecimal(currentRollingAverage, locale) : '—'"
                  unit="kg"
                />
              </div>
            </TabsContent>

            <TabsContent v-if="hasFatData" value="fat">
              <LineChart :points="bodyFatPoints" :format-value="(v) => formatDecimal(v, locale)" />
            </TabsContent>

            <TabsContent v-if="hasWaterData" value="water">
              <LineChart :points="waterPoints" :format-value="(v) => formatDecimal(v, locale)" />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <Card>
        <CardContent class="flex flex-col gap-3 p-4">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-base font-semibold">{{ $t("progress.history.weeklySets.title") }}</h3>
            <Button type="button" variant="ghost" size="sm" @click="weeklySetsSheetOpen = true">
              {{ $t("progress.history.weeklySets.byPattern") }}
              <ChevronRight class="h-4 w-4 shrink-0" aria-hidden="true" />
            </Button>
          </div>
          <BarChart :bars="weeklySetBars" />
        </CardContent>
      </Card>
    </template>

    <Sheet v-model:open="weeklySetsSheetOpen">
      <SheetContent side="bottom">
        <SheetHeader class="text-left">
          <SheetTitle>{{ $t("progress.history.weeklySets.sheetTitle") }}</SheetTitle>
          <SheetDescription class="sr-only">{{ $t("progress.history.weeklySets.sheetDescription") }}</SheetDescription>
        </SheetHeader>
        <ul class="flex flex-col gap-4">
          <li v-for="entry in weeklySetsByPattern" :key="entry.pattern" class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between gap-2 text-sm">
              <span>{{ $t(`patterns.${entry.pattern}`) }}</span>
              <span class="metric-value text-muted-foreground">{{ entry.sets }}/{{ entry.target }}</span>
            </div>
            <Progress :model-value="Math.min(100, Math.round((entry.sets / entry.target) * 100))" />
          </li>
        </ul>
      </SheetContent>
    </Sheet>
  </div>
</template>
