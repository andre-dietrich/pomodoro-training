<script setup>
import { computed, inject, onMounted, onUnmounted, ref, watch, watchEffect } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { useProfileStore } from "../stores/profile.js";
import { useEquipmentStore } from "../stores/equipment.js";
import { useTrainingLogStore } from "../stores/trainingLog.js";
import { useBootstrapStore } from "../stores/bootstrap.js";
import { useAssessmentDraftsStore } from "../stores/assessmentDrafts.js";
import { EXERCISES } from "../data/exercises.js";
import { toLocalDateString } from "../domain/date.js";
import {
  ASSESSMENT_ITEM_KEYS,
  buildBenchmarkRecord,
  buildCalibrationRecords,
  firstOpenItemKey,
  isAssessmentComplete,
} from "../domain/assessment.js";
import { getHeroImageUrl } from "../assets/exerciseImages.js";
import { formatDate, formatKg } from "../lib/format.js";
import AssessmentHub from "../components/assessment/AssessmentHub.vue";
import PushupTestStep from "../components/baseline/PushupTestStep.vue";
import PullupTestStep from "../components/baseline/PullupTestStep.vue";
import DumbbellCalibrationStep from "../components/baseline/DumbbellCalibrationStep.vue";
import BenchmarkTopSetStep from "../components/baseline/BenchmarkTopSetStep.vue";
import LoadingSpinner from "../components/LoadingSpinner.vue";
import StatTile from "../components/StatTile.vue";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { CircleCheck } from "@lucide/vue";

// Task 30 (Spec §4.7): ein View für Baseline (`/assessment/baseline`) und Benchmark
// (`/assessment/benchmark`), ersetzt BaselineAssistantView/BenchmarkView. Hub mit sieben Kacheln in
// beliebiger Reihenfolge (README §19 "Nicht zwingend alle Tests am selben Tag"); jedes Ergebnis landet
// sofort im persistierten Entwurf (stores/assessmentDrafts.js), `finish()` schreibt erst bei 7/7 den
// Benchmark + je Hantelübung eine Session/SetLog und räumt den Entwurf danach ab.
const CONFIG = {
  baseline: {
    titleKey: "assessment.title.baseline",
    introTextKey: "baseline.intro.text",
    startKey: "baseline.intro.start",
    finishKey: "assessment.hub.finishBaseline",
    doneTitleKey: "baseline.done.title",
    doneTextKey: "baseline.done.text",
  },
  benchmark: {
    titleKey: "assessment.title.benchmark",
    introTextKey: "assessment.benchmarkIntro.text",
    startKey: "benchmark.start",
    finishKey: "assessment.hub.finishBenchmark",
    doneTitleKey: "benchmark.done.title",
    doneTextKey: "benchmark.done.text",
  },
};

// Thumbnail/Anleitungs-Übung je Kachel: Liegestütz/Klimmzug laufen als push_up/pull_up.
const EXERCISE_ID_BY_KEY = { pushup: "push_up", pullup: "pull_up" };

const route = useRoute();
const router = useRouter();
const { t, locale } = useI18n();
const { toast } = useToast();
const profileStore = useProfileStore();
const equipmentStore = useEquipmentStore();
const trainingLog = useTrainingLogStore();
const bootstrapStore = useBootstrapStore();
const draftsStore = useAssessmentDraftsStore();

const kind = computed(() => (route.params.kind === "benchmark" ? "benchmark" : "baseline"));
const config = computed(() => CONFIG[kind.value]);

const loading = ref(true);
const phase = ref("hub"); // 'hub' | 'step' | 'done'
const activeKey = ref(null);
const saving = ref(false);
const doneResults = ref(null);

const draft = computed(() => draftsStore.byKind[kind.value] ?? null);
const results = computed(() => draft.value?.results ?? {});

function exerciseFor(key) {
  const id = EXERCISE_ID_BY_KEY[key] ?? key;
  return EXERCISES.find((e) => e.id === id);
}

onMounted(async () => {
  try {
    await Promise.all([profileStore.load(), equipmentStore.data ? null : equipmentStore.load(), trainingLog.load()]);
    await draftsStore.load(kind.value);
  } finally {
    loading.value = false;
  }
});

// Same component instance is reused when navigating /assessment/baseline <-> /benchmark directly.
watch(kind, async (next) => {
  backToHub();
  doneResults.value = null;
  await draftsStore.load(next);
});

// FlowLayout (Task 29 pattern, see OnboardingView.vue): inside a tile step the bar shows
// ChevronLeft and returns to the hub; on the hub/done screen it stays X (close). Leaving via X
// from a step keeps everything already saved - the draft is persisted per tile.
const flowLayoutStepBack = inject("flowLayoutStepBack", null);
watchEffect(() => {
  if (flowLayoutStepBack) flowLayoutStepBack.value = phase.value === "step" ? backToHub : null;
});
onUnmounted(() => {
  if (flowLayoutStepBack) flowLayoutStepBack.value = null;
});

function backToHub() {
  activeKey.value = null;
  phase.value = "hub";
  window.scrollTo?.(0, 0);
}

function openItem(key) {
  activeKey.value = key;
  phase.value = "step";
  window.scrollTo?.(0, 0);
}

function startOrContinue() {
  const key = firstOpenItemKey(results.value);
  if (key) openItem(key);
}

async function saveResult(result) {
  try {
    await draftsStore.saveResult(kind.value, activeKey.value, result);
    backToHub();
  } catch (error) {
    console.error("assessment draft save failed", error);
    toast({ title: t("common.saveError"), variant: "destructive" });
  }
}

function formatResult(key, result) {
  if (!result) return null;
  if (key === "pushup" || key === "pullup") return t("assessment.tile.resultReps", { reps: result.repetitions });
  return t("assessment.tile.resultSet", {
    load: formatKg(result.load_each_kg, locale.value),
    reps: result.reps,
    rir: result.rir,
  });
}

const tiles = computed(() =>
  ASSESSMENT_ITEM_KEYS.map((key) => {
    const exercise = exerciseFor(key);
    const heroImage = exercise.variations[0]?.heroImage;
    const result = results.value[key] ?? null;
    return {
      key,
      name: key === "pushup" ? t("baseline.pushup.title") : key === "pullup" ? t("baseline.pullup.title") : t(`exercises.${key}.name`),
      imageUrl: heroImage ? getHeroImageUrl(heroImage, profileStore.data?.sex_for_reference_data) : null,
      done: result != null,
      resultText: formatResult(key, result),
    };
  }),
);

const startedOnText = computed(() =>
  draft.value?.startedAt
    ? t("assessment.hub.startedOn", { date: formatDate(new Date(draft.value.startedAt), locale.value) })
    : null,
);

// Benchmark-Vorschlag: zuletzt geloggte Last je Hantel dieser Übung (neueste zuerst).
function lastLoadFor(exerciseId) {
  const logs = trainingLog.setLogsByExercise.get(exerciseId) ?? [];
  const latest = [...logs].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0];
  return latest?.load_each_kg ?? null;
}

const activeExercise = computed(() => (activeKey.value ? exerciseFor(activeKey.value) : null));

async function finish() {
  if (saving.value || !isAssessmentComplete(results.value)) return;
  saving.value = true;
  try {
    const now = new Date();
    const date = toLocalDateString(now);
    const snapshot = JSON.parse(JSON.stringify(results.value));

    await trainingLog.saveBenchmark(buildBenchmarkRecord(snapshot, { date, bodyMassKg: profileStore.data?.body_mass_kg ?? null }));
    for (const record of buildCalibrationRecords(snapshot, {
      kind: kind.value,
      startedAt: draft.value.startedAt,
      now,
      date,
      exercises: EXERCISES,
    })) {
      await trainingLog.saveCalibrationResult(record);
    }
    await draftsStore.clear(kind.value);

    bootstrapStore.markBaselineDone();
    doneResults.value = snapshot;
    phase.value = "done";
    window.scrollTo?.(0, 0);
  } catch (error) {
    console.error("assessment finish failed", error);
    toast({ title: t("common.saveError"), variant: "destructive" });
  } finally {
    saving.value = false;
  }
}

const doneStats = computed(() => {
  const r = doneResults.value;
  if (!r) return [];
  const bench = r.dumbbell_bench_press;
  return [
    { label: t("assessment.done.pushups"), value: String(r.pushup.repetitions), unit: t("assessment.done.repsUnit") },
    { label: t("assessment.done.pullups"), value: String(r.pullup.repetitions), unit: t("assessment.done.repsUnit") },
    { label: t("assessment.done.bench"), value: `${formatKg(bench.load_each_kg, locale.value)} × ${bench.reps}`, unit: null },
  ];
});
</script>

<template>
  <LoadingSpinner v-if="loading" />

  <AssessmentHub
    v-else-if="phase === 'hub'"
    :title="$t(config.titleKey)"
    :intro-text="$t(config.introTextKey)"
    :start-label="$t(config.startKey)"
    :finish-label="$t(config.finishKey)"
    :started-on-text="startedOnText"
    :tiles="tiles"
    :saving="saving"
    @open="openItem"
    @start="startOrContinue"
    @finish="finish"
  />

  <template v-else-if="phase === 'step'">
    <PushupTestStep v-if="activeKey === 'pushup'" :initial="results.pushup ?? null" @next="saveResult" />
    <PullupTestStep v-else-if="activeKey === 'pullup'" :initial="results.pullup ?? null" @next="saveResult" />
    <DumbbellCalibrationStep
      v-else-if="kind === 'baseline'"
      :key="`baseline-${activeKey}`"
      :exercise="activeExercise"
      :equipment="equipmentStore.data?.dumbbells ?? null"
      :initial="results[activeKey] ?? null"
      @next="saveResult"
    />
    <BenchmarkTopSetStep
      v-else
      :key="`benchmark-${activeKey}`"
      :exercise="activeExercise"
      :equipment="equipmentStore.data?.dumbbells ?? null"
      :suggested-load="lastLoadFor(activeKey)"
      :initial="results[activeKey] ?? null"
      @next="saveResult"
    />
  </template>

  <div v-else-if="phase === 'done'" class="flex flex-col gap-6">
    <div class="flex flex-col items-center gap-2 pt-4 text-center">
      <CircleCheck class="check-pop h-12 w-12 text-[var(--color-success)]" aria-hidden="true" />
      <h1 class="text-xl font-semibold leading-tight">{{ $t(config.doneTitleKey) }}</h1>
      <p class="text-base text-muted-foreground">{{ $t(config.doneTextKey) }}</p>
    </div>

    <div class="grid grid-cols-2 gap-2">
      <StatTile
        v-for="(stat, index) in doneStats"
        :key="stat.label"
        :class="index === 2 && 'col-span-2'"
        :label="stat.label"
        :value="stat.value"
        :unit="stat.unit"
      />
    </div>

    <Button type="button" size="lg" class="w-full" @click="router.push('/')">{{ $t("assessment.done.toToday") }}</Button>
  </div>
</template>
