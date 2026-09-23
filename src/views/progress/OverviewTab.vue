<script setup>
// Spec Phase 4 §4.3 "Übersicht": dominante "Diese Woche"-Karte (Trainingstage-Ring + Wochensätze +
// Regelmäßigkeit), Adherence-Heatmap darunter im Collapsible (§3.1 "Adherence-Heatmap → Fortschritt ›
// Übersicht"), 3 StatTiles (stärkste Verbesserung / Körpergewicht / Trainingsalter), "Bestleistungen"
// (Top 3 + Sheet mit allen), Plateau-Hinweise als sichtbare Alerts (statt der alten unsichtbaren
// .advisory-Box). Alle Werte kommen aus dem Athletenmodell (athleteStore.profile) statt eigener
// Neuberechnung, wo das Modell den Wert bereits liefert.
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { Trophy, TrendingDown, ChevronDown } from "@lucide/vue";
import { useAthleteStore } from "../../stores/athlete.js";
import { useEquipmentStore } from "../../stores/equipment.js";
import { useTrainingLogStore } from "../../stores/trainingLog.js";
import { EXERCISES } from "../../data/exercises.js";
import { getTrainedDaysInWeek, getPersonalRecords } from "../../domain/progress.js";
import { getDayType } from "../../domain/planGenerator.js";
import { getDailyAdherenceMap } from "../../domain/calendar.js";
import { startOfWeek } from "../../domain/date.js";
import { formatDate, formatKg, formatDelta, formatPercent } from "@/lib/format.js";
import ProgressRing from "../../components/ProgressRing.vue";
import StatTile from "../../components/StatTile.vue";
import SectionHeader from "../../components/SectionHeader.vue";
import EmptyState from "../../components/EmptyState.vue";
import AdherenceHeatmap from "../../components/progress/AdherenceHeatmap.vue";
import { Card, CardContent } from "@/components/ui/card";
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@/components/ui/collapsible";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";

const DAY_MS = 24 * 60 * 60 * 1000;
// §35.3: reguläre Trainingssessions (wie trainingStatus.js) - Kalibrierung/Benchmark zählen nicht
// als "Einheit" für die Trainingsalter-Sublabel.
const TRAINING_DAY_TYPES = ["A", "B", "deload"];

const { t, locale } = useI18n();
const athleteStore = useAthleteStore();
const equipmentStore = useEquipmentStore();
const trainingLog = useTrainingLogStore();

const loading = ref(true);
const recordsSheetOpen = ref(false);

const now = new Date();
const weekStart = startOfWeek(now);

onMounted(async () => {
  try {
    await athleteStore.ensure();
  } finally {
    loading.value = false;
  }
});

const isEmpty = computed(() => trainingLog.setLogs.length === 0);
const athlete = computed(() => athleteStore.profile);

// ---- "Diese Woche" ----------------------------------------------------------------------------

const trainedDays = computed(() => getTrainedDaysInWeek(trainingLog.setLogs, weekStart));
const plannedDays = computed(() => {
  let count = 0;
  for (let i = 0; i < 7; i++) {
    const date = new Date(weekStart);
    date.setDate(date.getDate() + i);
    if (getDayType(date) != null) count += 1;
  }
  return count;
});
const weekRatio = computed(() => (plannedDays.value > 0 ? trainedDays.value / plannedDays.value : 0));

const weeklySetsTotal = computed(() =>
  athlete.value.trainingStatus.weeklySets.reduce((sum, entry) => sum + entry.sets, 0),
);

const adherenceText = computed(() => {
  const ratio = athlete.value.trainingStatus.adherence28d;
  return ratio != null ? formatPercent(ratio, locale.value) : "—";
});

const heatmapDays = computed(() =>
  getDailyAdherenceMap(trainingLog.sessions, equipmentStore.data, {
    fromDate: new Date(now.getTime() - 27 * DAY_MS),
    toDate: now,
  }),
);

// ---- StatTiles ----------------------------------------------------------------------------------

const strongestImprovement = computed(() => {
  let best = null;
  for (const [exerciseId, state] of Object.entries(athlete.value.strength.byExercise)) {
    if (state.trendSlopePerWeek == null || state.trendSlopePerWeek <= 0) continue;
    if (best == null || state.trendSlopePerWeek > best.slope) {
      best = { exerciseId, slope: state.trendSlopePerWeek };
    }
  }
  if (!best) return null;
  return {
    name: t(`exercises.${best.exerciseId}.name`),
    slope: best.slope,
    deltaText: formatDelta(best.slope, locale.value, "kg/Wo"),
  };
});

const bodyWeightTile = computed(() => {
  const mass = athlete.value.body.mass7dAvgKg;
  const trend = athlete.value.body.trendKgPerWeek;
  return {
    value: mass != null ? formatKg(mass, locale.value) : "—",
    delta: trend,
    deltaText: trend != null ? formatDelta(trend, locale.value, "kg/Wo") : null,
  };
});

function dateFromStr(dateStr) {
  return new Date(`${dateStr}T00:00:00`);
}

const activeSinceTile = computed(() => {
  const weeks = athlete.value.trainingStatus.trainingAgeWeeks;
  const value =
    weeks >= 8
      ? t("progress.overview.activeSinceMonths", { n: Math.round(weeks / 4.345) }, Math.round(weeks / 4.345))
      : t("progress.overview.activeSinceWeeks", { n: weeks }, weeks);
  const sessionsCount = trainingLog.sessions.filter(
    (s) => s.completed && TRAINING_DAY_TYPES.includes(s.day_type),
  ).length;
  return { value, sublabel: t("progress.overview.sessionsCount", { n: sessionsCount }, sessionsCount) };
});

// ---- Bestleistungen -------------------------------------------------------------------------

const personalRecords = computed(() => getPersonalRecords(trainingLog.setLogs));

function loadModeMultiplier(exercise) {
  return exercise.load_mode === "external_each_hand" ? 2 : 1;
}

const recordEntries = computed(() =>
  EXERCISES.filter((exercise) => personalRecords.value[exercise.id]).map((exercise) => {
    const record = personalRecords.value[exercise.id];
    const multiplier = loadModeMultiplier(exercise);
    const hasLoad = record.maxLoadKg != null;
    return {
      exercise,
      // Die angezeigte Zahl ist das tatsächlich bewegte Hantelgewicht (kein "beide Hanteln"-Faktor -
      // das ist die Ausrüstungsvorgabe, die man beim Training tatsächlich einstellt), nur die
      // Sortierung vergleicht Übungen mit ein/zwei Hanteln fair über das geschätzte Gesamt-e1RM.
      value: hasLoad ? formatKg(record.maxLoadKg, locale.value) : t("progress.records.reps", { value: record.maxReps }),
      date: hasLoad ? record.maxLoadDate : record.maxRepsDate,
      sortValue: hasLoad ? (record.maxE1RM ?? 0) * multiplier : record.maxReps,
    };
  }),
);

const sortedRecords = computed(() =>
  [...recordEntries.value].sort((a, b) => {
    if (a.date && b.date && a.date !== b.date) return b.date.localeCompare(a.date);
    if (a.date && !b.date) return -1;
    if (!a.date && b.date) return 1;
    return b.sortValue - a.sortValue;
  }),
);

const topRecords = computed(() => sortedRecords.value.slice(0, 3));
</script>

<template>
  <div class="flex flex-col gap-5">
    <template v-if="loading">
      <Skeleton class="h-52 w-full rounded-xl" />
      <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Skeleton class="h-20 rounded-xl" />
        <Skeleton class="h-20 rounded-xl" />
        <Skeleton class="col-span-2 h-20 rounded-xl sm:col-span-1" />
      </div>
      <Skeleton class="h-32 w-full rounded-xl" />
      <span class="sr-only">{{ $t("common.loading") }}</span>
    </template>

    <EmptyState v-else-if="isEmpty" :icon="Trophy" :title="$t('progress.overview.empty')" />

    <template v-else>
      <Card>
        <CardContent class="flex flex-col gap-4 p-4">
          <h2 class="text-sm font-semibold text-muted-foreground">{{ $t("progress.overview.thisWeek.title") }}</h2>

          <div class="flex items-center gap-5">
            <ProgressRing :percent="weekRatio" :size="96" :stroke-width="8">
              <span class="flex flex-col items-center">
                <span class="metric-value text-xl">{{ trainedDays }}/{{ plannedDays }}</span>
                <span class="text-[11px] text-muted-foreground">{{
                  $t("progress.overview.thisWeek.daysCaption")
                }}</span>
              </span>
            </ProgressRing>

            <div class="flex flex-1 flex-col gap-3">
              <div class="flex flex-col">
                <span class="text-xs text-muted-foreground">{{ $t("progress.overview.thisWeek.weeklySets") }}</span>
                <span class="metric-value text-lg">{{ weeklySetsTotal }}</span>
              </div>
              <div class="flex flex-col">
                <span class="text-xs text-muted-foreground">{{ $t("progress.overview.thisWeek.consistency") }}</span>
                <span class="metric-value text-lg">{{ adherenceText }}</span>
              </div>
            </div>
          </div>

          <Collapsible>
            <CollapsibleTrigger
              class="flex min-h-11 w-full items-center justify-between gap-2 text-sm font-medium text-muted-foreground [&[data-state=open]>svg]:rotate-180"
            >
              {{ $t("progress.overview.thisWeek.last4Weeks") }}
              <ChevronDown class="h-4 w-4 shrink-0 transition-transform duration-200" aria-hidden="true" />
            </CollapsibleTrigger>
            <CollapsibleContent class="pt-3">
              <AdherenceHeatmap :days="heatmapDays" />
            </CollapsibleContent>
          </Collapsible>
        </CardContent>
      </Card>

      <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <StatTile
          v-if="strongestImprovement"
          :label="$t('progress.overview.strongestImprovement')"
          :value="strongestImprovement.name"
          :delta="strongestImprovement.slope"
          :delta-text="strongestImprovement.deltaText"
        />
        <StatTile
          :label="$t('progress.body.weight')"
          :value="bodyWeightTile.value"
          :delta="bodyWeightTile.delta"
          :delta-text="bodyWeightTile.deltaText"
        />
        <StatTile
          :class="strongestImprovement ? 'col-span-2 sm:col-span-1' : ''"
          :label="$t('progress.overview.activeSince')"
          :value="activeSinceTile.value"
          :delta-text="activeSinceTile.sublabel"
        />
      </div>

      <Alert v-for="exerciseId in athlete.readiness.plateauSuspectedFor" :key="exerciseId" variant="info">
        <template #icon><TrendingDown /></template>
        <AlertDescription>
          {{ $t("progress.overview.plateauText", { exercise: $t(`exercises.${exerciseId}.name`) }) }}
        </AlertDescription>
      </Alert>

      <div class="flex flex-col gap-2">
        <SectionHeader :icon="Trophy" :title="$t('progress.records.title')">
          <Button
            v-if="sortedRecords.length > 3"
            type="button"
            variant="ghost"
            size="sm"
            @click="recordsSheetOpen = true"
          >
            {{ $t("progress.records.all") }}
          </Button>
        </SectionHeader>

        <EmptyState v-if="sortedRecords.length === 0" :title="$t('progress.records.empty')" />
        <ul v-else class="flex flex-col divide-y divide-border">
          <li v-for="record in topRecords" :key="record.exercise.id" class="flex min-h-14 items-center gap-3 py-2">
            <Trophy class="h-5 w-5 shrink-0 text-[var(--color-gold)]" aria-hidden="true" />
            <span class="min-w-0 flex-1 truncate text-base">{{ $t(`exercises.${record.exercise.id}.name`) }}</span>
            <span class="metric-value shrink-0 text-sm">{{ record.value }}</span>
            <span v-if="record.date" class="shrink-0 text-xs text-muted-foreground">
              {{ formatDate(dateFromStr(record.date), locale, { style: "short" }) }}
            </span>
          </li>
        </ul>
      </div>
    </template>

    <Sheet v-model:open="recordsSheetOpen">
      <SheetContent side="bottom">
        <SheetHeader class="text-left">
          <SheetTitle>{{ $t("progress.records.title") }}</SheetTitle>
          <SheetDescription class="sr-only">{{ $t("progress.records.sheetDescription") }}</SheetDescription>
        </SheetHeader>
        <ul class="flex max-h-[60vh] flex-col divide-y divide-border overflow-y-auto">
          <li v-for="record in sortedRecords" :key="record.exercise.id" class="flex min-h-14 items-center gap-3 py-2">
            <Trophy class="h-5 w-5 shrink-0 text-[var(--color-gold)]" aria-hidden="true" />
            <span class="min-w-0 flex-1 truncate text-base">{{ $t(`exercises.${record.exercise.id}.name`) }}</span>
            <span class="metric-value shrink-0 text-sm">{{ record.value }}</span>
            <span v-if="record.date" class="shrink-0 text-xs text-muted-foreground">
              {{ formatDate(dateFromStr(record.date), locale, { style: "short" }) }}
            </span>
          </li>
        </ul>
      </SheetContent>
    </Sheet>
  </div>
</template>
