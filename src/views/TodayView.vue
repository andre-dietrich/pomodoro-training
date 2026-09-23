<script>
// Streak-Meilenstein (7/30/100 Tage) als einmaliger Toast statt Dauer-Badge (§3.1 "Entfernt:
// StreakMilestoneBadge (→ einmaliger Toast)"). Nichts wird persistiert: "heute ist Meilenstein-Tag"
// ergibt sich aus getStreakMilestone(streakDays). Modul-Variable, damit ein erneutes Öffnen von Heute
// in derselben App-Sitzung nicht noch einmal toastet.
let lastMilestoneToastKey = null;
</script>

<script setup>
// Spec Phase 4 §4.1 (Heute, Rewrite): EIN dominantes Element (NextUnitCard) + EIN Motivationselement
// (OnTrackCard). Sichtbare Zahlen: Streak, Last, Wdh-Bereich, RIR, Letztes Mal, Uhrzeit. Punkte-Chip,
// Schnellübersicht-Kacheln, Wochen-Punkteringe/Krone und das Meilenstein-Badge sind entfallen (§3.1).
import { computed, h, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { Check, Circle, CircleCheck, CircleDot, Info, Leaf, TriangleAlert } from "@lucide/vue";
import { useEquipmentStore } from "../stores/equipment.js";
import { usePlanStore } from "../stores/plan.js";
import { useTrainingLogStore } from "../stores/trainingLog.js";
import { useAthleteStore } from "../stores/athlete.js";
import { useProfileStore } from "../stores/profile.js";
import { useProjectionsStore } from "../stores/projections.js";
import { useScheduleStore } from "../stores/schedule.js";
import { useExerciseAvailabilityStore } from "../stores/exerciseAvailability.js";
import { EXERCISES } from "../data/exercises.js";
import { getDayType, getTargetForExercise } from "../domain/planGenerator.js";
import { planForDate } from "../domain/calendar.js";
import { prescribeSession } from "../domain/athlete/prescribeSession.js";
import { isBenchmarkDue } from "../domain/benchmark.js";
import { evaluateExercise, resolveCurrentVariation } from "../domain/progression.js";
import {
  isDeloadActiveForExercise,
  getDeloadReasonForExercise,
  excludeDeloadSessions,
  getCurrentStreakDays,
  isStreakPaused,
} from "../domain/progress.js";
import { getStreakMilestone } from "../domain/gamification.js";
import { getRecommendedLoad, groupSetLogsIntoExposures, resolveStartingLoadKg } from "../domain/loadRecommendation.js";
import { toLocalDateString, startOfWeek } from "../domain/date.js";
import { getHeroImageUrl } from "../assets/exerciseImages.js";
import { formatDate, formatKg } from "@/lib/format.js";
import PageHeader from "../components/PageHeader.vue";
import StreakChip from "../components/StreakChip.vue";
import EmptyState from "../components/EmptyState.vue";
import WeekStrip from "../components/today/WeekStrip.vue";
import DaySheet from "../components/today/DaySheet.vue";
import NextUnitCard from "../components/today/NextUnitCard.vue";
import OnTrackCard from "../components/today/OnTrackCard.vue";
import RecoveryCheckInSheet from "../components/training/RecoveryCheckInSheet.vue";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";

// Spec §4.1 Punkt 4: Dauer = restSeconds·(sets−1) + sets·45 s (45 s ≈ ein Arbeitssatz).
const SECONDS_PER_SET = 45;

const { t, locale } = useI18n();
const router = useRouter();
const { toast } = useToast();
const equipmentStore = useEquipmentStore();
const planStore = usePlanStore();
const trainingLog = useTrainingLogStore();
const athleteStore = useAthleteStore();
const profileStore = useProfileStore();
const projectionsStore = useProjectionsStore();
const scheduleStore = useScheduleStore();
const availabilityStore = useExerciseAvailabilityStore();

const now = new Date();
const todayDateStr = toLocalDateString(now);

const loading = ref(true);
const lastPerformance = ref(null);
const benchmarkDue = ref(false);
const deloadActive = ref(false);
const deloadReason = ref(null); // "FATIGUE" | "JOINT_PAIN" | null
const recommendedLoadKg = ref(null); // null: reine Körpergewichtsübung, keine Last (§81)
// Fix round 1 (Task 12 Review): Status der letzten Exposition (§56/§79) und der aktuellen
// Lastempfehlung (§30) - prescribeSession braucht beide für §105 Vorrang 1.
const lastExposureStatus = ref(null);
const loadStatus = ref(null);
const streakDays = ref(0);
const streakPaused = ref(false);

const daySheetDate = ref(null);
const checkInOpen = ref(false);

function dateFromStr(dateStr) {
  return new Date(`${dateStr}T00:00:00`);
}

function weekdayLong(date) {
  return new Intl.DateTimeFormat(locale.value, { weekday: "long" }).format(date);
}

// ---- Kopf ----------------------------------------------------------------------------------

const dateLine = computed(() => formatDate(now, locale.value, { style: "weekday" }));

const greeting = computed(() => {
  const hour = now.getHours();
  const part = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  return t(`today.greeting.${part}`);
});

const streakState = computed(() => {
  if (deloadActive.value) return "deload";
  if (streakPaused.value) return "paused";
  return "active";
});

// ---- Woche / Tagesblöcke ---------------------------------------------------------------------

// Heute: planStore.blocks (inkl. Overrides + Ausschlüsse); andere Tage: dieselbe Pipeline über
// domain/calendar.planForDate.
function blocksForDate(dateStr) {
  if (dateStr === todayDateStr) return planStore.blocks;
  return planForDate(dateFromStr(dateStr), equipmentStore.data, scheduleStore.overrides, [
    ...availabilityStore.excluded.keys(),
  ]);
}

const weekDays = computed(() => {
  const weekStart = startOfWeek(now);
  // Zwei Buchstaben ("Mo Di Mi …" / "Mo Tu We …") - "narrow" (M/D/M/D) war mehrdeutig.
  const letterFormatter = new Intl.DateTimeFormat(locale.value, { weekday: "short" });
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + i);
    const dateStr = toLocalDateString(date);
    const blocks = getDayType(date) === null ? [] : blocksForDate(dateStr);
    const completed = trainingLog.completedExerciseIdsFor(dateStr);
    const done = blocks.filter((b) => completed.includes(b.exercise_id)).length;
    let state = "planned";
    if (blocks.length === 0) state = "rest";
    else if (done === blocks.length) state = "done";
    else if (done > 0) state = "partial";
    return {
      date: dateStr,
      letter: letterFormatter.format(date).replace(/\.$/, "").slice(0, 2),
      label: weekdayLong(date),
      state,
      isToday: dateStr === todayDateStr,
    };
  });
});

function blockStatus(block, dateStr) {
  if (trainingLog.completedExerciseIdsFor(dateStr).includes(block.exercise_id)) return "done";
  if (dateStr === todayDateStr && block.exercise_id === planStore.nextBlock?.exercise_id) return "current";
  return "upcoming";
}

const todaySlots = computed(() =>
  planStore.blocks.map((block) => ({ ...block, status: blockStatus(block, todayDateStr) })),
);

const SLOT_ICON = { done: CircleCheck, current: CircleDot, upcoming: Circle };

// Getrennt von daySheetDate, damit der Inhalt während der Schließ-Animation stehen bleibt.
const daySheetOpen = ref(false);

const daySheet = computed(() => {
  if (!daySheetDate.value) return { title: "", description: "", blocks: [], editable: false };
  const date = dateFromStr(daySheetDate.value);
  const dayType = getDayType(date);
  const blocks = dayType === null ? [] : blocksForDate(daySheetDate.value);
  return {
    title: formatDate(date, locale.value, { style: "weekday" }),
    // Nur heute/zukünftige Tage sind verschiebbar - vergangene Blöcke sind bereits gelaufen.
    editable: daySheetDate.value >= todayDateStr,
    description: dayType ? t(`today.dayType.${dayType}`) : t("today.daySheet.restTitle"),
    blocks: blocks.map((block) => ({ ...block, status: blockStatus(block, daySheetDate.value) })),
  };
});

function openDaySheet(dateStr) {
  daySheetDate.value = dateStr;
  daySheetOpen.value = true;
}

async function changeTime({ exerciseId, time }) {
  const dateStr = daySheetDate.value;
  if (!dateStr) return;
  await scheduleStore.setOverride(dateStr, exerciseId, time);
  if (dateStr === todayDateStr) {
    await planStore.loadToday(equipmentStore.data);
    await loadNextUnit();
  }
}

// Nächster Trainingstag nach heute (für Ruhetag/"alles erledigt"): erster Tag mit Blöcken + dessen
// früheste Uhrzeit.
const nextTrainingDay = computed(() => {
  for (let i = 1; i <= 7; i++) {
    const date = new Date(now);
    date.setDate(now.getDate() + i);
    if (getDayType(date) === null) continue;
    const blocks = blocksForDate(toLocalDateString(date));
    if (blocks.length === 0) continue;
    const time = blocks.map((b) => b.scheduled_time).sort()[0];
    return { isTomorrow: i === 1, day: weekdayLong(date), time };
  }
  return null;
});

const restDayText = computed(() => {
  const next = nextTrainingDay.value;
  if (!next) return null;
  return next.isTomorrow
    ? t("today.nextSession.tomorrow", { time: next.time })
    : t("today.nextSession.onDay", { day: next.day, time: next.time });
});

const allDoneText = computed(() => {
  const total = planStore.blocks.length;
  const done = todaySlots.value.filter((b) => b.status === "done").length;
  const parts = [t("today.allDoneSummary", { done, total })];
  const next = nextTrainingDay.value;
  if (next) {
    parts.push(
      next.isTomorrow
        ? t("today.againTomorrow", { time: next.time })
        : t("today.againOn", { day: next.day, time: next.time }),
    );
  }
  return parts.join(" · ");
});

// CircleCheck mit einmaligem "check-pop" (motion.css) für den Alles-erledigt-Zustand.
function PoppingCheck(_, { attrs }) {
  return h(CircleCheck, { ...attrs, class: [attrs.class, "check-pop text-primary"] });
}
PoppingCheck.inheritAttrs = false;

// ---- Nächste Einheit -------------------------------------------------------------------------

const nextExercise = computed(() =>
  planStore.nextBlock ? EXERCISES.find((e) => e.id === planStore.nextBlock.exercise_id) : null,
);

// §103/§105: prescribeSession bündelt Rampe (§23) und Tagesform (§105) auf die reguläre
// Plan-Vorgabe - Heute zeigt nur `display` und `reasons`.
const prescription = computed(() =>
  nextExercise.value
    ? prescribeSession({
        athlete: athleteStore.profile,
        exercise: nextExercise.value,
        dayType: planStore.dayType,
        deloadActive: deloadActive.value,
        loadStatus: loadStatus.value,
        lastExposureStatus: lastExposureStatus.value,
      })
    : null,
);

const prescriptionReasonsText = computed(() => {
  const reasons = prescription.value?.reasons ?? [];
  if (reasons.length === 0) return null;
  return t("training.prescriptionWhy", { reasons: reasons.map((key) => t(key)).join(" · ") });
});

function kgNumber(kg) {
  // formatKg liefert "20 kg" - KpiValue zeigt Zahl und Einheit getrennt (Einheit kleiner).
  return formatKg(kg, locale.value).replace(/\s*kg$/, "");
}

const currentVariationName = computed(() => {
  const exercise = nextExercise.value;
  if (!exercise || exercise.variations.length <= 1) return null;
  const variationId =
    athleteStore.profile?.strength?.byExercise?.[exercise.id]?.currentVariationId ??
    resolveCurrentVariation(exercise, trainingLog.setLogsByExercise.get(exercise.id) ?? []).id;
  const variation = exercise.variations.find((v) => v.id === variationId);
  return variation?.nameKey ? t(variation.nameKey) : null;
});

const nextUnit = computed(() => {
  const exercise = nextExercise.value;
  const display = prescription.value?.display;
  if (!exercise || !display) return null;

  const [repMin, repMax] = display.repRange;
  const sets = display.sets;
  const [rirMin, rirMax] = display.rirRange;
  // §81: Körpergewichtsübungen (keine Last oder Leiter-Übung ohne Zusatzlast) zeigen den
  // Wdh-Bereich als dominanten Wert statt "0 kg".
  const bodyweight =
    recommendedLoadKg.value == null || (exercise.progression_type !== "load" && recommendedLoadKg.value === 0);

  const last = lastPerformance.value;
  let lastText = t("today.noPreviousData");
  if (last) {
    lastText =
      last.load_each_kg > 0
        ? t("today.lastTimeLoad", { load: formatKg(last.load_each_kg, locale.value), reps: last.reps, rir: last.rir })
        : t("today.lastTimeReps", { reps: last.reps, rir: last.rir });
  }

  const heroImage = exercise.variations[0]?.heroImage;
  return {
    exerciseName: t(`exercises.${exercise.id}.name`),
    variationName: currentVariationName.value,
    imageUrl: heroImage ? getHeroImageUrl(heroImage, profileStore.data?.sex_for_reference_data) : null,
    time: planStore.nextBlock?.scheduled_time ?? null,
    durationMin: Math.ceil((display.restSeconds * (sets - 1) + sets * SECONDS_PER_SET) / 60),
    kpiValue: bodyweight ? t("today.repRange", { repMin, repMax }) : kgNumber(recommendedLoadKg.value),
    kpiUnit: bodyweight ? t("today.repsUnit") : t("today.load"),
    setsText: bodyweight ? t("today.sets", { sets }, sets) : t("today.setsReps", { sets, repMin, repMax }, sets),
    rirText: t("today.rir", { rir: rirMin === rirMax ? `${rirMin}` : `${rirMin}–${rirMax}` }),
    lastText,
    reasonsText: prescriptionReasonsText.value,
  };
});

const deloadTextKey = computed(() => {
  if (deloadReason.value === "FATIGUE") return "benchmark.deload.textFatigue";
  if (deloadReason.value === "JOINT_PAIN") return "benchmark.deload.textJointPain";
  return "benchmark.deload.text";
});

async function loadNextUnit() {
  lastPerformance.value = null;
  deloadActive.value = false;
  deloadReason.value = null;
  recommendedLoadKg.value = null;
  lastExposureStatus.value = null;
  loadStatus.value = null;
  if (!planStore.nextBlock) return;

  const setLogs = trainingLog.setLogs;
  const sessions = trainingLog.sessions;
  const recoveryLogs = trainingLog.recoveryLogs;
  const exerciseId = planStore.nextBlock.exercise_id;
  const exercise = nextExercise.value;

  lastPerformance.value = await planStore.getLastPerformance(exerciseId);
  deloadActive.value = isDeloadActiveForExercise({ setLogs, exerciseId, recoveryLogs, sessions, now: new Date() });
  deloadReason.value = getDeloadReasonForExercise({ setLogs, exerciseId, recoveryLogs, sessions });

  // §105 Punkt 4: Basis-Bewertungsregeln (unabhängig von Rampe/Tagesform), vorab gebraucht für die
  // letzte-Exposition-Auswertung UND die Lastempfehlung.
  const base = getTargetForExercise(exercise, planStore.dayType, deloadActive.value);
  const baseRules = { lowerReps: base.repRange[0], upperReps: base.repRange[1], targetRir: base.rirRange[0] };

  const exerciseNonDeloadLogs = excludeDeloadSessions(
    setLogs.filter((log) => log.exercise_id === exerciseId),
    sessions,
  );
  lastExposureStatus.value = evaluateExercise(groupSetLogsIntoExposures(exerciseNonDeloadLogs), baseRules).status;

  // §81: gleiche Lastempfehlung wie TrainingView.vue (onMounted).
  if (exercise.load_mode !== "bodyweight") {
    const currentLoadKg = resolveStartingLoadKg(
      lastPerformance.value?.load_each_kg,
      exercise.progression_type,
      equipmentStore.data?.dumbbells,
    );
    if (exercise.progression_type === "load") {
      const recommendation = getRecommendedLoad({
        setLogs: exerciseNonDeloadLogs,
        currentLoadKg,
        movementPattern: exercise.movement_pattern,
        targetRules: baseRules,
        equipment: equipmentStore.data?.dumbbells,
      });
      recommendedLoadKg.value = recommendation.loadKg;
      loadStatus.value = recommendation.status;
    } else {
      recommendedLoadKg.value = currentLoadKg;
    }
  }
}

function startTraining() {
  router.push({ path: "/training", query: { exercise: planStore.nextBlock.exercise_id } });
}

// ---- OnTrackCard (§4.1 Punkt 6, Daten aus projectionsStore.todayChip, §107) -------------------

function goalTitle(goal) {
  const exercise = goal.exercise_id ? t(`exercises.${goal.exercise_id}.name`) : "";
  let value;
  if (goal.type === "body_mass" || goal.type === "exercise_e1rm") value = formatKg(goal.target_value, locale.value);
  else if (goal.type === "relative_strength")
    value = new Intl.NumberFormat(locale.value, { minimumFractionDigits: 1, maximumFractionDigits: 2 }).format(
      goal.target_value,
    );
  else value = String(goal.target_value);
  return t(`goals.title.${goal.type}`, { exercise, value });
}

function missingPointsFor(goal) {
  const forecast = goal.type === "body_mass" ? projectionsStore.bodyMass : projectionsStore.byExercise[goal.exercise_id];
  return forecast?.missing?.points ?? null;
}

const onTrack = computed(() => {
  const headline = projectionsStore.todayChip?.headline;
  if (!headline) {
    return { status: "SET_GOAL", statusText: t("today.onTrack.setGoal"), sentence: t("today.onTrack.setGoalText") };
  }

  const statusText = t(`today.onTrack.status.${headline.status}`);
  const goal = goalTitle(headline.goal);
  if (headline.status === "ACHIEVED") {
    return { status: headline.status, statusText, sentence: t("today.onTrack.achieved", { goal }) };
  }
  if (headline.projectedDate) {
    const date = formatDate(dateFromStr(headline.projectedDate), locale.value, { style: "medium" });
    return { status: headline.status, statusText, sentence: t("today.onTrack.forecast", { goal, date }) };
  }
  if (headline.reason === "NOT_ENOUGH_DATA") {
    const count = missingPointsFor(headline.goal);
    const sentence =
      count > 0 ? t("today.onTrack.needData", { count }, count) : t("today.onTrack.needDataNoCount");
    return { status: "NEED_DATA", statusText, sentence };
  }
  return { status: headline.status, statusText, sentence: t("today.onTrack.goalOnly", { goal }) };
});

// ---- Check-in (§54) --------------------------------------------------------------------------

const todayRecoveryLog = computed(() => trainingLog.todayRecoveryLog(todayDateStr));
// Nur ein vollständiger Check-in zählt als "erledigt" - eine reine Pausentag-Markierung nicht.
const checkInDone = computed(() => todayRecoveryLog.value?.sleep_quality_1_to_5 != null);

async function saveRecoveryLog(record) {
  await trainingLog.saveRecoveryLog(record);
}

// ---- Laden -----------------------------------------------------------------------------------

onMounted(async () => {
  try {
    // §103: athleteStore.ensure() lädt profile/equipment/trainingLog. Profil-/Baseline-Redirects
    // übernimmt der Router-Guard (requiresProfile/requiresBaseline).
    await athleteStore.ensure();
    // scheduleStore.load() übernimmt planStore.loadToday (unten) - hier nicht doppelt laden.
    await availabilityStore.load();
    benchmarkDue.value = isBenchmarkDue(trainingLog.benchmarks, new Date());

    await planStore.loadToday(equipmentStore.data);

    const setLogs = trainingLog.setLogs;
    const recoveryLogs = trainingLog.recoveryLogs;
    streakDays.value = getCurrentStreakDays(setLogs, new Date(), recoveryLogs);
    streakPaused.value = isStreakPaused(recoveryLogs, new Date());

    await loadNextUnit();

    try {
      await projectionsStore.recompute();
    } catch (error) {
      // Prognosen sind Zusatzinfo - ein Fehler dort darf Heute nicht blockieren (OnTrackCard fällt
      // auf "Ziel setzen" zurück).
      console.error("projections recompute failed", error);
    }

    const milestone = getStreakMilestone(streakDays.value);
    const milestoneKey = milestone ? `${todayDateStr}:${milestone}` : null;
    if (milestoneKey && milestoneKey !== lastMilestoneToastKey) {
      lastMilestoneToastKey = milestoneKey;
      toast({ title: t("gamification.streakMilestone", { count: milestone }), variant: "success" });
    }
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="flex flex-col gap-5">
    <template v-if="loading">
      <div class="flex items-start justify-between gap-3" aria-hidden="true">
        <div class="flex flex-col gap-2">
          <Skeleton class="h-4 w-40" />
          <Skeleton class="h-8 w-52" />
        </div>
        <Skeleton class="h-8 w-24 rounded-full" />
      </div>
      <Skeleton class="h-14 w-full rounded-lg" />
      <Skeleton class="h-96 w-full rounded-xl" />
      <Skeleton class="h-16 w-full rounded-xl" />
      <span class="sr-only">{{ $t("common.loading") }}</span>
    </template>

    <template v-else>
      <PageHeader :eyebrow="dateLine" :title="greeting">
        <StreakChip :days="streakDays" :state="streakState" />
      </PageHeader>

      <WeekStrip :days="weekDays" @select="openDaySheet" />

      <Alert v-if="deloadActive" variant="warning">
        <template #icon><TriangleAlert /></template>
        <AlertTitle>{{ $t("benchmark.deload.title") }}</AlertTitle>
        <AlertDescription>{{ $t(deloadTextKey) }}</AlertDescription>
      </Alert>

      <Alert v-if="benchmarkDue" variant="info">
        <template #icon><Info /></template>
        <AlertTitle>{{ $t("benchmark.due") }}</AlertTitle>
        <AlertDescription>{{ $t("benchmark.dueText") }}</AlertDescription>
        <Button type="button" size="sm" class="mt-3 min-h-11" @click="router.push('/assessment/benchmark')">
          {{ $t("benchmark.start") }}
        </Button>
      </Alert>

      <Card v-if="planStore.dayType === null">
        <CardContent class="p-4">
          <EmptyState
            :icon="Leaf"
            :title="$t('today.restDay')"
            :text="restDayText"
            :action-label="$t('today.browseExercises')"
            @action="router.push('/exercises')"
          />
        </CardContent>
      </Card>

      <NextUnitCard v-else-if="nextUnit" v-bind="nextUnit" @start="startTraining" />

      <Card v-else>
        <CardContent class="p-4">
          <EmptyState :icon="PoppingCheck" :title="$t('today.allDone')" :text="allDoneText" />
        </CardContent>
      </Card>

      <ul v-if="todaySlots.length" class="flex gap-2 overflow-x-auto pb-1" :aria-label="$t('today.slots.label')">
        <li v-for="slot in todaySlots" :key="slot.exercise_id" class="shrink-0">
          <button
            type="button"
            :class="[
              'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-sm metric-value transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
              slot.status === 'current' ? 'border-primary font-semibold text-foreground' : 'text-muted-foreground',
            ]"
            :aria-label="`${slot.scheduled_time} ${$t(`exercises.${slot.exercise_id}.name`)}: ${$t(`today.slots.status.${slot.status}`)}`"
            @click="openDaySheet(todayDateStr)"
          >
            <component
              :is="SLOT_ICON[slot.status]"
              :class="['h-4 w-4 shrink-0', slot.status === 'upcoming' ? '' : 'text-primary']"
              aria-hidden="true"
            />
            {{ slot.scheduled_time }}
          </button>
        </li>
      </ul>

      <OnTrackCard :status="onTrack.status" :status-text="onTrack.statusText" :sentence="onTrack.sentence" />

      <Card>
        <CardContent class="p-2">
          <Button
            v-if="checkInDone"
            type="button"
            variant="ghost"
            class="w-full justify-start text-base"
            @click="checkInOpen = true"
          >
            <Check class="text-primary" aria-hidden="true" />
            {{ $t("today.checkIn.done") }}
          </Button>
          <div v-else class="flex min-h-11 items-center justify-between gap-3 pl-2">
            <span class="text-base font-medium">{{ $t("today.checkIn.prompt") }}</span>
            <Button type="button" variant="secondary" size="sm" class="min-h-11 px-4" @click="checkInOpen = true">
              {{ $t("today.checkIn.button") }}
            </Button>
          </div>
        </CardContent>
      </Card>
    </template>

    <DaySheet
      v-model:open="daySheetOpen"
      :title="daySheet.title"
      :description="daySheet.description"
      :blocks="daySheet.blocks"
      :editable="daySheet.editable"
      @change-time="changeTime"
    />

    <RecoveryCheckInSheet
      v-model:open="checkInOpen"
      :date="todayDateStr"
      :initial-record="todayRecoveryLog"
      @save="saveRecoveryLog"
    />
  </div>
</template>
