<script setup>
// Spec Phase 4 §4.3 "Prognose & Ziele" (ASCII-Layout, oben -> unten): Kennzahl-Select, dominante
// ForecastChart (12 Wochen, Ziellinie, Meilensteine, Sicherheit der Schätzung), Szenario-Card
// "Wenn du so weitermachst" (nur status OK, Pflicht-Disclaimer), Ziele-Liste + GoalSheet.
// README §51 (Prognose immer als Bereich, "nicht garantiert"), §52 (LOW -> "Noch k Trainingstage"),
// §106 (Zielmodell), §107 (12-Wochen-Prognose, Szenario nur als Bereiche). Daten ausschließlich aus
// projections/goals/athlete-Stores - kein db/-Zugriff.
//
// Szenario-Gate (`anyForecast`/`scenarioForCard`): hat noch KEINE Kennzahl eine Prognose (neuer
// Nutzer), liefert buildScenario trotzdem SUPPRESSED/LOW_ADHERENCE (Adherence 0). Die Zeile
// "weniger als 60 % deiner Einheiten" wäre dort irreführend - die leere Chart-Card erklärt bereits,
// was fehlt. Deshalb wird die ScenarioCard dann mit `scenario = null` gerendert (zeigt nichts).
import { computed, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { ChartLine, Plus, Target } from "@lucide/vue";
import { useProjectionsStore } from "../../stores/projections.js";
import { useGoalsStore } from "../../stores/goals.js";
import { useAthleteStore } from "../../stores/athlete.js";
import { EXERCISES } from "../../data/exercises.js";
import { bmi } from "../../domain/metrics.js";
import { milestoneLabel, milestoneMetricKey } from "@/lib/goalFormat.js";
import ForecastChart from "../../components/charts/ForecastChart.vue";
import EmptyState from "../../components/EmptyState.vue";
import SectionHeader from "../../components/SectionHeader.vue";
import MetricSelect from "../../components/progress/MetricSelect.vue";
import ScenarioCard from "../../components/progress/ScenarioCard.vue";
import GoalRow from "../../components/progress/GoalRow.vue";
import GoalSheet from "../../components/progress/GoalSheet.vue";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";

const METRIC_STORAGE_KEY = "microstrength.forecast.metric";
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const ACHIEVED_VISIBLE_DAYS = 14;
const FORECAST_WEEKS = 12;

const { t, locale } = useI18n();
const projections = useProjectionsStore();
const goalsStore = useGoalsStore();
const athleteStore = useAthleteStore();

const loading = ref(true);
const selectedMetric = ref(readStoredMetric());
const sheetOpen = ref(false);
const editGoal = ref(null);

function readStoredMetric() {
  try {
    return localStorage.getItem(METRIC_STORAGE_KEY);
  } catch {
    return null;
  }
}

watch(selectedMetric, (value) => {
  try {
    if (value) localStorage.setItem(METRIC_STORAGE_KEY, value);
  } catch {
    // Browser-Speicher ist nur Komfort (zuletzt gewählte Kennzahl) - ohne ihn einfach Default.
  }
});

onMounted(async () => {
  try {
    await projections.recompute();
  } catch (error) {
    console.error("projections recompute failed", error);
  } finally {
    loading.value = false;
  }
});

const athlete = computed(() => athleteStore.profile);
const heightCm = computed(() => athlete.value.static.heightCm ?? null);
const goalsById = computed(() => Object.fromEntries(goalsStore.items.map((g) => [g.id, g])));

// ---- 1. Kennzahl-Auswahl --------------------------------------------------------------------

const exerciseIds = computed(() => EXERCISES.map((e) => e.id).filter((id) => projections.byExercise[id]));

const metricOptions = computed(() => [
  { value: "bodyMass", label: t("forecast.metric.bodyMass") },
  { value: "bmi", label: t("forecast.metric.bmi") },
  ...exerciseIds.value.map((id) => ({ value: `exercise:${id}`, label: t(`exercises.${id}.name`) })),
]);

// Default: Körpergewicht, wenn es eine Prognose hat, sonst die erste Übung mit Prognose (sonst die
// erste Übung überhaupt, sonst Körpergewicht).
const defaultMetric = computed(() => {
  if (projections.bodyMass?.status === "OK") return "bodyMass";
  const withForecast = exerciseIds.value.find((id) => projections.byExercise[id].status === "OK");
  const first = withForecast ?? exerciseIds.value[0];
  return first ? `exercise:${first}` : "bodyMass";
});

const activeMetric = computed(() =>
  metricOptions.value.some((o) => o.value === selectedMetric.value) ? selectedMetric.value : defaultMetric.value,
);

function onMetricChange(value) {
  if (value) selectedMetric.value = value;
}

// ---- 2. Prognose der gewählten Kennzahl ------------------------------------------------------

function formatNumber(value, decimals) {
  return new Intl.NumberFormat(locale.value, { minimumFractionDigits: 0, maximumFractionDigits: decimals }).format(value);
}

function isOpenGoal(goal) {
  return goal.achieved_at == null && goal.archived_at == null;
}

// Ziellinie: das erste offene Ziel dieser Kennzahl. relative_strength wird über das aktuelle
// 7-Tage-Mittel in kg umgerechnet (die Chart-Achse ist e1RM in kg); BMI hat keine Zieltypen.
function goalLineFor(metric) {
  const open = goalsStore.items.filter(isOpenGoal);
  if (metric === "bodyMass") return open.find((g) => g.type === "body_mass")?.target_value ?? null;
  if (!metric.startsWith("exercise:")) return null;
  const id = metric.slice("exercise:".length);
  const direct = open.find((g) => g.exercise_id === id && (g.type === "exercise_e1rm" || g.type === "exercise_reps"));
  if (direct) return direct.target_value;
  const relative = open.find((g) => g.exercise_id === id && g.type === "relative_strength");
  const massKg = athlete.value.body.mass7dAvgKg ?? athlete.value.body.massKg ?? null;
  return relative && massKg != null ? relative.target_value * massKg : null;
}

const view = computed(() => {
  const metric = activeMetric.value;

  if (metric === "bodyMass" || metric === "bmi") {
    const f = projections.bodyMass;
    const isBmi = metric === "bmi";
    if (isBmi && heightCm.value == null) return { metric, empty: { title: t("forecast.noHeight") } };
    const history = f?.history ?? [];
    const series = (isBmi ? f?.bmiSeries : f?.series) ?? [];
    const currentRaw = isBmi ? athlete.value.body.bmi : athlete.value.body.mass7dAvgKg;
    return {
      metric,
      status: f?.status ?? "NOT_ENOUGH_DATA",
      missing: f?.missing ?? { points: 4, spanDays: 14 },
      pointsNoun: "measurements",
      title: t(isBmi ? "forecast.subtitle.bmi" : "forecast.subtitle.bodyMass"),
      unit: isBmi ? "" : "kg",
      decimals: 1,
      confidence: f?.confidence ?? "LOW",
      pointCount: f?.fit?.n ?? 0,
      history: isBmi ? history.map((p) => ({ t: p.t, value: bmi(p.value, heightCm.value) })) : history,
      series,
      current: currentRaw ?? series[0]?.value ?? null,
      goal: isBmi ? null : goalLineFor(metric),
    };
  }

  const id = metric.slice("exercise:".length);
  const f = projections.byExercise[id];
  const isReps = f?.kind === "reps";
  const variationId = athlete.value.strength.byExercise[id]?.currentVariationId ?? null;
  return {
    metric,
    exerciseId: id,
    status: f?.status ?? "NOT_ENOUGH_DATA",
    missing: f?.missing ?? { points: 4, spanDays: 14 },
    pointsNoun: "trainingDays",
    title: isReps
      ? t("forecast.subtitle.reps", {
          variation: variationId ? t(`exercises.${id}.variations.${variationId}.name`) : t(`exercises.${id}.name`),
        })
      : // §37: "beide Hanteln" nur, wenn die Gesamtlast wirklich aus zwei Hanteln besteht.
        t(
          EXERCISES.find((e) => e.id === id)?.load_mode === "external_each_hand"
            ? "forecast.subtitle.e1rmBothHands"
            : "forecast.subtitle.e1rm",
        ),
    unit: isReps ? t("forecast.unitReps") : "kg",
    decimals: isReps ? 0 : 1,
    confidence: f?.confidence ?? "LOW",
    pointCount: f?.fit?.n ?? 0,
    history: f?.history ?? [],
    series: f?.series ?? [],
    current: f?.series?.[0]?.value ?? null,
    goal: goalLineFor(metric),
    nextVariation: isReps ? (f?.nextVariation ?? null) : null,
  };
});

const hasForecast = computed(() => view.value.status === "OK" && view.value.series.length >= 2);

// §107: der geglättete Wochenschritt der Prognose (bereits physiologisch begrenzt), nicht die rohe
// Regressionssteigung.
const ratePerWeek = computed(() => (hasForecast.value ? view.value.series[1].value - view.value.series[0].value : 0));

const currentText = computed(() =>
  view.value.current != null ? formatNumber(view.value.current, view.value.decimals) : "—",
);

// Meilensteine im Chart: nur die der gewählten Kennzahl, die innerhalb der 12 Wochen beginnen
// (ForecastChart zeichnet nie darüber hinaus, §51/§107). Kurzlabels, höchstens 2 und mit
// mindestens 4 Wochen Abstand, damit sich die Beschriftungen nicht überlagern - die vollständigen
// Sätze stehen in der Szenario-Card darunter.
const CHART_MILESTONE_MAX = 2;
const CHART_MILESTONE_MIN_GAP_WEEKS = 4;

const chartMilestones = computed(() => {
  if (!hasForecast.value || projections.scenario?.status !== "OK") return [];
  const series = view.value.series;
  const todayT = series[0].t;
  const picked = [];
  for (const m of projections.scenario.milestones) {
    if (picked.length >= CHART_MILESTONE_MAX) break;
    const week = Math.round(m.weekRange.earliest);
    if (week < 1 || week > FORECAST_WEEKS) continue;
    if (milestoneMetricKey(m, goalsById.value) !== view.value.metric) continue;
    if (picked.some((p) => Math.abs(p.week - week) < CHART_MILESTONE_MIN_GAP_WEEKS)) continue;
    picked.push({ week, milestone: m });
  }
  return picked.map(({ week, milestone }) => {
    const point = series.find((p) => p.weeksAhead === week) ?? series[series.length - 1];
    return {
      t: todayT + week * WEEK_MS,
      value: point.value,
      label: milestoneLabel(milestone, { t, locale: locale.value, goalsById: goalsById.value, short: true }),
    };
  });
});

// §52: LOW -> keine Prognose, sondern "Noch k Trainingstage/Messungen". Fehlen nur noch Tage
// Abstand (genug Punkte, aber < 14 Tage Zeitspanne), wird das stattdessen gesagt.
const emptyForecast = computed(() => {
  if (view.value.empty) return view.value.empty;
  if (hasForecast.value) return null;
  const points = view.value.missing?.points ?? 0;
  const days = Math.ceil(view.value.missing?.spanDays ?? 0);
  const pointsKey = view.value.pointsNoun === "measurements" ? "forecast.needMeasurements" : "forecast.needPoints";
  if (points > 0) {
    return {
      title: t(pointsKey, { k: points }, points),
      text: days > 0 ? t("forecast.needSpanExtra", { d: days }, days) : null,
    };
  }
  return { title: t("forecast.needSpan", { d: days }, days), text: null };
});

const nextVariationText = computed(() => {
  const next = view.value.nextVariation;
  if (!hasForecast.value || !next) return null;
  if (next.atTopRung) return t("forecast.topRung");
  if (next.weeks?.earliest == null) return null;
  return t("forecast.nextVariation", { earliest: next.weeks.earliest, latest: next.weeks.latest ?? "…" });
});

// ---- 3. Szenario -----------------------------------------------------------------------------

// Bereiche der 4-Wochen-Blöcke: nach außen gerundet (lower ab-, upper aufgerundet), damit der
// angezeigte Bereich den berechneten nie verengt.
function formatRange(lower, upper) {
  const decimals = view.value.decimals === 0 || view.value.metric.startsWith("exercise:") ? 0 : 1;
  const factor = 10 ** decimals;
  const fmt = new Intl.NumberFormat(locale.value, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  const lo = fmt.format(Math.floor(lower * factor) / factor);
  const hi = fmt.format(Math.ceil(upper * factor) / factor);
  const range = lo === hi ? lo : `${lo}–${hi}`;
  return view.value.unit ? `${range} ${view.value.unit}` : range;
}

// Ganz ohne Prognose (neuer Nutzer) erklärt die leere Chart-Card bereits alles - die
// Unterdrückungszeile ("weniger als 60 % ...") wäre dort nur verwirrend und entfällt.
const anyForecast = computed(
  () => projections.bodyMass?.status === "OK" || Object.values(projections.byExercise).some((f) => f.status === "OK"),
);
const scenarioForCard = computed(() =>
  projections.scenario?.status === "SUPPRESSED" && !anyForecast.value ? null : projections.scenario,
);

// ---- 4. Ziele --------------------------------------------------------------------------------

// Offene Ziele aus projections.goals (bewertet) - dazu kürzlich erreichte (14 Tage nach
// achieved_at, mit Gold-Badge), die projections.goals nach dem Markieren nicht mehr enthält. Der
// Goal-Datensatz kommt immer frisch aus goalsStore (archiviert/erreicht nach dem letzten recompute).
const goalRows = computed(() => {
  const now = Date.now();
  const rows = [];
  const seen = new Set();

  for (const entry of projections.goals) {
    const goal = goalsById.value[entry.goal.id] ?? entry.goal;
    if (goal.archived_at != null) continue;
    seen.add(goal.id);
    if (goal.achieved_at != null) {
      if (now - new Date(goal.achieved_at).getTime() > ACHIEVED_VISIBLE_DAYS * DAY_MS) continue;
      rows.push({ ...entry, goal, status: "ACHIEVED", progressPercent: 100 });
    } else {
      rows.push({ ...entry, goal });
    }
  }

  for (const goal of goalsStore.items) {
    if (seen.has(goal.id) || goal.archived_at != null || goal.achieved_at == null) continue;
    if (now - new Date(goal.achieved_at).getTime() > ACHIEVED_VISIBLE_DAYS * DAY_MS) continue;
    rows.push({ goal, status: "ACHIEVED", progressPercent: 100 });
  }

  return rows;
});

function openNewGoal() {
  editGoal.value = null;
  sheetOpen.value = true;
}

function openEditGoal(entry) {
  editGoal.value = entry.goal;
  sheetOpen.value = true;
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <template v-if="loading">
      <Skeleton class="h-11 w-full rounded-lg" />
      <Skeleton class="h-72 w-full rounded-xl" />
      <Skeleton class="h-40 w-full rounded-xl" />
      <Skeleton class="h-32 w-full rounded-xl" />
      <span class="sr-only">{{ $t("common.loading") }}</span>
    </template>

    <template v-else>
      <!-- 1. Kennzahl -->
      <MetricSelect :model-value="activeMetric" :options="metricOptions" @update:model-value="onMetricChange" />

      <!-- 2. Prognose -->
      <Card>
        <CardContent class="flex flex-col gap-2 p-4">
          <EmptyState
            v-if="emptyForecast"
            :icon="ChartLine"
            :title="emptyForecast.title"
            :text="emptyForecast.text"
          />
          <template v-else>
            <ForecastChart
              :title="view.title"
              :current="currentText"
              :unit="view.unit"
              :rate-per-week="ratePerWeek"
              :confidence="view.confidence"
              :point-count="view.pointCount"
              :history="view.history"
              :forecast="view.series"
              :goal="view.goal"
              :milestones="chartMilestones"
              :locale="locale"
            />
            <p v-if="nextVariationText" class="text-sm">{{ nextVariationText }}</p>
            <p class="text-xs text-muted-foreground">{{ $t("forecast.caption") }}</p>
          </template>
        </CardContent>
      </Card>

      <!-- 3. Szenario -->
      <ScenarioCard
        :scenario="scenarioForCard"
        :metric-key="activeMetric"
        :goals-by-id="goalsById"
        :format-range="formatRange"
      />

      <!-- 4. Ziele -->
      <section class="flex flex-col gap-2">
        <SectionHeader :title="$t('goals.section')" :icon="Target">
          <Button type="button" size="sm" class="gap-1" @click="openNewGoal">
            <Plus class="h-4 w-4" aria-hidden="true" />
            {{ $t("goals.add") }}
          </Button>
        </SectionHeader>
        <Card>
          <CardContent class="flex flex-col px-4 py-1">
            <EmptyState v-if="goalRows.length === 0" :icon="Target" :title="$t('goals.empty')" />
            <template v-for="(entry, index) in goalRows" :key="entry.goal.id">
              <Separator v-if="index > 0" />
              <GoalRow :entry="entry" @select="openEditGoal" />
            </template>
          </CardContent>
        </Card>
      </section>
    </template>

    <GoalSheet v-model:open="sheetOpen" :goal="editGoal" />
  </div>
</template>
