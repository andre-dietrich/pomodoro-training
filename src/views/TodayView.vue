<script setup>
import { onMounted, ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { useProfileStore } from "../stores/profile.js";
import { useEquipmentStore } from "../stores/equipment.js";
import { usePlanStore } from "../stores/plan.js";
import { useTrainingLogStore } from "../stores/trainingLog.js";
import { useAthleteStore } from "../stores/athlete.js";
import { loadBenchmarksOrRedirect } from "../router/index.js";
import { EXERCISES } from "../data/exercises.js";
import { getDayType, getTargetForExercise, BASE_SETS_PER_BLOCK } from "../domain/planGenerator.js";
import { prescribeSession } from "../domain/athlete/prescribeSession.js";
import { isBenchmarkDue } from "../domain/benchmark.js";
import { evaluateExercise } from "../domain/progression.js";
import {
  isDeloadActiveForExercise,
  getDeloadReasonForExercise,
  excludeDeloadSessions,
  getCurrentStreakDays,
  isStreakPaused,
  getPersonalRecords,
  getTrainedDaysInWeek,
  getBestRepsInRange,
} from "../domain/progress.js";
import { getStreakMilestone, getPointsForDate } from "../domain/gamification.js";
import { getRecommendedLoad, groupSetLogsIntoExposures, resolveStartingLoadKg } from "../domain/loadRecommendation.js";
import { toLocalDateString, startOfWeek } from "../domain/date.js";
import SafetyBanner from "../components/SafetyBanner.vue";
import LoadingSpinner from "../components/LoadingSpinner.vue";
import RecoveryCheckIn from "../components/RecoveryCheckIn.vue";
import StreakBadge from "../components/gamification/StreakBadge.vue";
import StreakMilestoneBadge from "../components/gamification/StreakMilestoneBadge.vue";
import ProgressRing from "../components/ProgressRing.vue";
import { Button } from "@/components/ui/button";

const { t, locale } = useI18n();
const router = useRouter();
const profileStore = useProfileStore();
const equipmentStore = useEquipmentStore();
const planStore = usePlanStore();
const trainingLog = useTrainingLogStore();
const athleteStore = useAthleteStore();

const loading = ref(true);
const lastPerformance = ref(null);
const benchmarkDue = ref(false);
const deloadActive = ref(false);
const deloadReason = ref(null); // "FATIGUE" | "JOINT_PAIN" | null
const recommendedLoadKg = ref(null); // null: exercise is pure bodyweight, no weight to show (§81)
const todayDateStr = toLocalDateString(new Date());
const todayRecoveryLog = ref(null); // §54: today's recovery check-in, if already logged
const streakDays = ref(0); // Redesign-Plan Batch 3: reine Motivationsanzeige, keine Trainingslogik
// Mockup-Brief 2026-08-28, Batch 2 Punkt 3: "pausiert" statt "gebrochen" nach 14 durchgehend
// geschützten Tagen ohne Training.
const streakPaused = ref(false);
// Batch 2 Punkt 4: nur an dem Tag gesetzt, an dem streakDays exakt 7/30/100 erreicht.
const streakMilestone = ref(null);
// Mockup-Brief 2026-08-28, Finaler Batch-1-Umsetzungsplan Punkt 7: Summe aus calculatePointsForSet
// über heutige setLogs (kein Ring/Hero, nur eine einfache Zahl neben dem Streak-Badge).
const pointsToday = ref(0);
// Batch-4-Umsetzungsplan Punkt 1: Status je heutigem Mikro-Workout-Slot (planStore.blocks), reine
// Anzeige - Herleitung identisch zu planStore.loadToday's internem completedExerciseIds.
const todayCompletedExerciseIds = ref([]);
// Batch-4-Umsetzungsplan Punkt 2: { date, label, points, isToday } je Tag der laufenden Kalenderwoche.
const weeklyPoints = ref([]);
// "X von N Tagen" (reine Zähllogik, kein §58-Adherence-%-Duplikat, siehe Trainer-Reibungspunkt 8) -
// N ist bewusst NICHT der feste Mockup-Wert 6, sondern die Zahl der tatsächlich geplanten
// A/B-Trainingstage dieser Woche (getDayType, aktuell Mo-Fr -> 5): ein fixes "6" wäre mit dem
// bestehenden Wochenschema nie erreichbar (siehe Abschlussbericht).
const trainedDaysThisWeek = ref(0);
const plannedTrainingDaysThisWeek = ref(0);
// Batch-4-Umsetzungsplan Punkt 3: 3 Kacheln (Liegestütz/Klimmzug/Körpergewicht), je { key, label,
// valueText, delta, deltaText }.
const quickStats = ref([]);

const nextExercise = computed(() =>
  planStore.nextBlock ? EXERCISES.find((e) => e.id === planStore.nextBlock.exercise_id) : null,
);

// Fix round 1 (Review): letzte-Exposition-Status (§56/§79) und aktuelle Lastempfehlung (§30),
// beide unten in onMounted berechnet (die Daten dafür sind ohnehin schon geladen/berechnet) -
// vorher blieben diese immer null, sodass die Startseite eine Schmerz-/Lastreduktions-Blockade
// nie zeigte, obwohl TrainingView sie für dieselbe Übung bereits anwendet.
const lastExposureStatus = ref(null);
const loadStatus = ref(null);

// §103/§105: prescribeSession bündelt Rampe (§23) und Tagesform (§105) auf die reguläre
// Plan-Vorgabe - Startseite zeigt nur `display` (angepasste Anzeige) und `reasons`,
// `evaluationRules` bleiben unten für getRecommendedLoad die reinen Basisregeln (§105 Punkt 4).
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

const target = computed(() => prescription.value?.display ?? null);

const setsPerBlock = computed(() => prescription.value?.display.sets ?? BASE_SETS_PER_BLOCK);

const prescriptionReasonsText = computed(() => {
  const reasons = prescription.value?.reasons ?? [];
  if (reasons.length === 0) return null;
  return t("training.prescriptionWhy", { reasons: reasons.map((key) => t(key)).join(" · ") });
});

// Batch-4-Umsetzungsplan Punkt 1: gleiches Dot-Pattern wie der Block-Fortschritt in TrainingView.vue
// (Batch 1), hier auf planStore.blocks angewendet statt fest auf den aktuellen Block.
const timelineBlocks = computed(() =>
  planStore.blocks.map((block) => ({
    ...block,
    status: todayCompletedExerciseIds.value.includes(block.exercise_id)
      ? "done"
      : block.exercise_id === planStore.nextBlock?.exercise_id
        ? "current"
        : "upcoming",
  })),
);

// §81: Startseite listet Zielgewicht als Pflichtinfo neben Zielwiederholungen/Ziel-RIR.
const targetRepsText = computed(() => {
  if (!target.value) return "";
  const repArgs = { sets: setsPerBlock.value, repMin: target.value.repRange[0], repMax: target.value.repRange[1] };
  if (recommendedLoadKg.value === null) return t("today.targetReps", repArgs);
  return t("today.targetRepsWithLoad", { ...repArgs, load: recommendedLoadKg.value });
});

const deloadTextKey = computed(() => {
  if (deloadReason.value === "FATIGUE") return "benchmark.deload.textFatigue";
  if (deloadReason.value === "JOINT_PAIN") return "benchmark.deload.textJointPain";
  return "benchmark.deload.text";
});

onMounted(async () => {
  try {
    await profileStore.load();
    if (!profileStore.isComplete) {
      router.replace("/onboarding");
      return;
    }

    const benchmarks = await loadBenchmarksOrRedirect(router);
    if (!benchmarks) return;
    benchmarkDue.value = isBenchmarkDue(benchmarks, new Date());

    // §103: athleteStore.ensure() loads profile/equipment/trainingLog together (profileStore.load()
    // here is a cheap repeat of the call above, needed for the onboarding-redirect check) - this
    // guarantees athleteStore.profile (used by prescribeSession below) is never built from a still-
    // empty trainingLog/equipment store.
    await athleteStore.ensure();
    await planStore.loadToday(equipmentStore.data);

    const recoveryLogs = trainingLog.recoveryLogs;
    todayRecoveryLog.value = trainingLog.todayRecoveryLog(todayDateStr);

    // Unabhängig von nextBlock berechnet - die Streak soll auch an einem Ruhetag sichtbar bleiben.
    const setLogs = trainingLog.setLogs;
    const sessions = trainingLog.sessions;
    streakDays.value = getCurrentStreakDays(setLogs, new Date(), recoveryLogs);
    streakPaused.value = isStreakPaused(recoveryLogs, new Date());
    streakMilestone.value = getStreakMilestone(streakDays.value);

    // Rules pro Log rekonstruiert aus dem jeweiligen Kalendertag (getDayType) + der jeweiligen
    // Session's day_type ("deload" oder nicht) - beides ist für vergangene Logs bereits bekannt/
    // geloggt, kein erneutes isDeloadActiveForExercise nötig (das wäre eine live Neubewertung, nicht
    // der historische Stand zum Logging-Zeitpunkt). getPointsForDate kapselt das (Batch-4-
    // Umsetzungsplan Punkt 2) - wiederverwendet hier für "heute" und unten für die Wochenübersicht.
    pointsToday.value = getPointsForDate({ setLogs, sessions, exercises: EXERCISES, date: new Date() });

    // Batch-4-Umsetzungsplan Punkt 1: Status je heutigem Mikro-Workout-Slot, identisch zu
    // planStore.loadToday's interner completedExerciseIds-Herleitung.
    todayCompletedExerciseIds.value = sessions
      .filter((s) => s.date === todayDateStr && s.completed)
      .map((s) => s.exercise_id);

    // Batch-4-Umsetzungsplan Punkt 2: 7-Tage-Punktereihe + "X von N Tagen"-Fortschritt für die
    // laufende (Mo-So-)Kalenderwoche.
    const weekStart = startOfWeek(new Date());
    const weekdayFormatter = new Intl.DateTimeFormat(locale.value, { weekday: "short" });
    const days = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date(weekStart);
      date.setDate(date.getDate() + i);
      days.push({
        date: toLocalDateString(date),
        label: weekdayFormatter.format(date),
        points: getPointsForDate({ setLogs, sessions, exercises: EXERCISES, date }),
        isToday: toLocalDateString(date) === todayDateStr,
      });
    }
    const maxDayPoints = Math.max(0, ...days.map((d) => d.points));
    // Batch 13 (catchier): Krone auf dem Bestwert-Tag der Woche (Mockup-Brief Seite 1), nur wenn
    // überhaupt Punkte erzielt wurden - sonst würde ein leerer 0-Punkte-Tag "gekrönt".
    weeklyPoints.value = days.map((d) => ({
      ...d,
      percent: maxDayPoints > 0 ? d.points / maxDayPoints : 0,
      isBest: maxDayPoints > 0 && d.points === maxDayPoints,
    }));
    trainedDaysThisWeek.value = getTrainedDaysInWeek(setLogs, weekStart);
    plannedTrainingDaysThisWeek.value = days.filter((d) => getDayType(new Date(d.date)) !== null).length;

    // Batch-4-Umsetzungsplan Punkt 3: Schnellübersicht-Kacheln, Deltas aus bereits vorhandenen
    // Funktionen (getPersonalRecords, bodyMeasurements) - kein neues Domain-Konzept.
    const measurements = trainingLog.bodyMeasurements;
    const personalRecords = getPersonalRecords(setLogs);
    const weekAgo = new Date(weekStart);
    weekAgo.setDate(weekAgo.getDate() - 7);
    const tiles = [];
    for (const exerciseId of ["push_up", "pull_up"]) {
      const currentReps = personalRecords[exerciseId]?.maxReps ?? null;
      if (currentReps === null) continue;
      const thisWeekBest = getBestRepsInRange(setLogs, exerciseId, weekStart, new Date());
      const lastWeekBest = getBestRepsInRange(setLogs, exerciseId, weekAgo, weekStart);
      const delta = thisWeekBest != null && lastWeekBest != null ? thisWeekBest - lastWeekBest : null;
      tiles.push({
        key: exerciseId,
        label: t(`exercises.${exerciseId}.name`),
        valueText: t("today.quickStats.reps", { value: currentReps }),
        delta,
        deltaText: delta != null ? t("today.quickStats.delta", { sign: delta > 0 ? "+" : "", value: delta }) : null,
      });
    }
    const latestMeasurement = [...measurements].sort((a, b) => b.date.localeCompare(a.date))[0];
    if (latestMeasurement?.body_mass_kg != null) {
      const weekAgoStr = toLocalDateString(weekAgo);
      const previousMeasurement = [...measurements]
        .filter((m) => m.date <= weekAgoStr && m.body_mass_kg != null)
        .sort((a, b) => b.date.localeCompare(a.date))[0];
      const delta = previousMeasurement ? latestMeasurement.body_mass_kg - previousMeasurement.body_mass_kg : null;
      tiles.push({
        key: "body_mass_kg",
        label: t("more.bodyData.bodyMass"),
        valueText: t("today.quickStats.weight", { value: latestMeasurement.body_mass_kg }),
        delta,
        deltaText:
          delta != null
            ? t("today.quickStats.delta", { sign: delta > 0 ? "+" : "", value: delta.toFixed(1) })
            : null,
      });
    }
    quickStats.value = tiles;

    if (planStore.nextBlock) {
      lastPerformance.value = await planStore.getLastPerformance(planStore.nextBlock.exercise_id);

      const exerciseId = planStore.nextBlock.exercise_id;
      deloadActive.value = isDeloadActiveForExercise({ setLogs, exerciseId, recoveryLogs, sessions, now: new Date() });
      deloadReason.value = getDeloadReasonForExercise({ setLogs, exerciseId, recoveryLogs, sessions });

      // §105 Punkt 4: Basis-Bewertungsregeln (unabhängig von Rampe/Tagesform) - identisch zu dem, was
      // prescribeSession() unten selbst als `evaluationRules` liefern würde, hier aber schon vorab
      // gebraucht, um die letzte-Exposition-Auswertung UND die Lastempfehlung zu berechnen, bevor
      // prescribeSession() aufgerufen wird (siehe loadStatus/lastExposureStatus-Fix unten).
      const base = getTargetForExercise(nextExercise.value, planStore.dayType, deloadActive.value);
      const baseRules = { lowerReps: base.repRange[0], upperReps: base.repRange[1], targetRir: base.rirRange[0] };

      // Fix round 1 (Review): §105 Vorrang 1 braucht den Status der letzten Exposition dieser Übung -
      // dieselben nonDeload-Sätze, mit den Basisregeln ausgewertet, wie TrainingView es tut.
      const exerciseNonDeloadLogs = excludeDeloadSessions(
        setLogs.filter((log) => log.exercise_id === exerciseId),
        sessions,
      );
      lastExposureStatus.value = evaluateExercise(groupSetLogsIntoExposures(exerciseNonDeloadLogs), baseRules).status;

      // §81: same load-recommendation call as TrainingView.vue (onMounted) — mirrored here so the
      // Startseite can show the target weight instead of only reps/RIR.
      if (nextExercise.value.load_mode !== "bodyweight") {
        const currentLoadKg = resolveStartingLoadKg(
          lastPerformance.value?.load_each_kg,
          nextExercise.value.progression_type,
          equipmentStore.data?.dumbbells,
        );
        if (nextExercise.value.progression_type === "load") {
          // Fix round 1 (Review): Status der aktuellen Lastempfehlung ebenfalls an prescribeSession
          // weiterreichen (§105 Vorrang 1) - dieselbe Empfehlung, die ohnehin schon für die
          // Gewichtsanzeige berechnet wird.
          const recommendation = getRecommendedLoad({
            setLogs: exerciseNonDeloadLogs,
            currentLoadKg,
            movementPattern: nextExercise.value.movement_pattern,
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
  } finally {
    loading.value = false;
  }
});

function startTraining() {
  router.push({ path: "/training", query: { exercise: planStore.nextBlock.exercise_id } });
}

async function saveRecoveryLog(record) {
  await trainingLog.saveRecoveryLog(record);
  todayRecoveryLog.value = record;
}
</script>

<template>
  <div class="today-header">
    <h1>{{ $t("nav.today") }}</h1>
    <div class="today-header__gamification">
      <span class="points-chip metric-value">{{ $t("gamification.pointsToday", { count: pointsToday }) }}</span>
      <StreakBadge :streak-days="streakDays" :deload-active="deloadActive" :paused="streakPaused" />
      <StreakMilestoneBadge v-if="streakMilestone" :milestone="streakMilestone" />
    </div>
  </div>

  <LoadingSpinner v-if="loading" />

  <template v-if="!loading">
    <!-- Batch-4-Umsetzungsplan Punkt 1: gleiches Dot-Pattern wie der Block-Fortschritt in
         TrainingView.vue (Batch 1) - reine Anzeige aus planStore.blocks, keine neue Logik.
         Batch 13 (catchier): additiver Card-Wrapper + Section-Icon, kein neues Datenmodell. -->
    <section v-if="timelineBlocks.length" class="today-timeline rounded-xl border bg-card text-card-foreground shadow">
      <h3 class="section-title">
        <svg class="section-title__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 7v5l3.5 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        {{ $t("today.timeline.title", { count: timelineBlocks.length }) }}
      </h3>
      <ol class="today-timeline__list">
        <li v-for="block in timelineBlocks" :key="block.exercise_id" class="today-timeline__item">
          <span
            class="today-timeline__dot"
            :class="{
              'today-timeline__dot--done': block.status === 'done',
              'today-timeline__dot--current': block.status === 'current',
            }"
          />
          <span class="today-timeline__time">{{ block.scheduled_time }}</span>
        </li>
      </ol>
    </section>

    <div v-if="benchmarkDue" class="benchmark-banner">
      <strong>{{ $t("benchmark.due") }}</strong>
      <p>{{ $t("benchmark.dueText") }}</p>
      <router-link to="/benchmark">{{ $t("benchmark.start") }}</router-link>
    </div>

    <SafetyBanner v-if="deloadActive" variant="warning" :title="$t('benchmark.deload.title')">
      {{ $t(deloadTextKey) }}
    </SafetyBanner>

    <p v-if="planStore.dayType === null">{{ $t("today.restDay") }}</p>

    <template v-else-if="nextExercise">
      <div class="today-next rounded-xl border bg-card text-card-foreground shadow transition-transform duration-100 active:translate-y-px active:scale-[0.99] motion-reduce:transition-none">
        <span class="today-next__label metric-label">{{ $t("today.nextLabel") }}</span>
        <h2 class="today-next__title">{{ $t(`exercises.${nextExercise.id}.name`) }}</h2>

        <div class="today-target">
          <p class="today-target__reps">{{ targetRepsText }}</p>
          <p class="today-target__rir">
            {{ $t("today.targetRir", { rirMin: target.rirRange[0], rirMax: target.rirRange[1] }) }}
          </p>
        </div>

        <!-- §103/§105: nur sichtbar, wenn prescribeSession Rampe/Tagesform/Deload/Blockade angewendet
             hat - reasons ist sonst ein leeres Array. -->
        <p v-if="prescriptionReasonsText" class="today-prescription-why">{{ prescriptionReasonsText }}</p>

        <p v-if="lastPerformance" class="today-last">
          {{ $t("today.lastTime", { reps: lastPerformance.reps, rir: lastPerformance.rir }) }}
        </p>
        <p v-else class="today-last">{{ $t("today.noPreviousData") }}</p>

        <Button type="button" @click="startTraining">{{ $t("today.start") }}</Button>
      </div>
    </template>

    <p v-else>{{ $t("today.allDone") }}</p>

    <!-- Batch-4-Umsetzungsplan Punkt 3: Deltas aus getPersonalRecords/bodyMeasurements, kein neues
         Domain-Konzept. Batch 13 (catchier): Icon je Kachel + Tap-Feedback, gleiche Daten. -->
    <section v-if="quickStats.length" class="today-quickstats">
      <h3 class="section-title">
        <svg class="section-title__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4 19h16M8 19V9m4 10V5m4 14v-7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        {{ $t("today.quickStats.title") }}
      </h3>
      <div class="today-quickstats__grid">
        <div v-for="stat in quickStats" :key="stat.key" class="today-quickstats__tile rounded-xl border bg-card text-card-foreground shadow transition-transform duration-100 active:translate-y-px active:scale-[0.99] motion-reduce:transition-none">
          <span class="metric-label">{{ stat.label }}</span>
          <span class="today-quickstats__value metric-value">{{ stat.valueText }}</span>
          <span
            v-if="stat.deltaText"
            class="today-quickstats__delta"
            :class="{
              'today-quickstats__delta--positive': stat.delta > 0,
              'today-quickstats__delta--negative': stat.delta < 0,
            }"
          >
            <svg v-if="stat.delta" class="today-quickstats__delta-arrow" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path :d="stat.delta > 0 ? 'M12 19V5M6 11l6-6 6 6' : 'M12 5v14M6 13l6 6 6-6'" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            {{ stat.deltaText }}
          </span>
        </div>
      </div>
    </section>

    <!-- Batch-4-Umsetzungsplan Punkt 2: 7-Tage-Reihe (calculatePointsForSet je Tag statt nur heute)
         + reine Zähllogik "X von N Tagen", bewusst kein §58-Adherence-%-Duplikat. Batch 13
         (catchier): Card-Wrapper + Krone auf dem Bestwert-Tag (Mockup-Brief Seite 1 sieht das
         explizit vor, war bisher nicht umgesetzt). -->
    <section v-if="weeklyPoints.length" class="today-week rounded-xl border bg-card text-card-foreground shadow">
      <h3 class="section-title">
        <svg class="section-title__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M3 3v18h18M7 15l4-5 3 3 5-7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        {{ $t("today.week.title") }}
      </h3>
      <div class="today-week__days">
        <div
          v-for="day in weeklyPoints"
          :key="day.date"
          class="today-week__day"
          :class="{ 'today-week__day--today': day.isToday }"
        >
          <svg v-if="day.isBest" class="today-week__crown" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M3 8l3.5 3L12 5l5.5 6L21 8l-2 10H5L3 8z" />
          </svg>
          <ProgressRing :percent="day.percent" :size="32" :stroke-width="4">
            <span class="today-week__day-points">{{ day.points }}</span>
          </ProgressRing>
          <span class="today-week__day-label">{{ day.label }}</span>
        </div>
      </div>
      <p class="today-week__goal">
        {{ $t("today.week.goal", { count: trainedDaysThisWeek, total: plannedTrainingDaysThisWeek }) }}
      </p>
      <div class="today-week__goal-bar">
        <div
          class="today-week__goal-fill"
          :style="{
            width: `${plannedTrainingDaysThisWeek > 0 ? Math.min(100, (trainedDaysThisWeek / plannedTrainingDaysThisWeek) * 100) : 0}%`,
          }"
        />
      </div>
    </section>

    <RecoveryCheckIn :date="todayDateStr" :initial-record="todayRecoveryLog" @save="saveRecoveryLog" />
  </template>
</template>

<style scoped>
.today-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.today-header__gamification {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.points-chip {
  padding: var(--space-1) var(--space-3);
  border-radius: var(--radius-pill);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  font-size: 0.9rem;
}

.benchmark-banner {
  margin-bottom: var(--space-4);
  padding: var(--space-3);
  border-radius: var(--radius);
  background: var(--color-surface);
  border: 1px solid var(--color-accent);
}

.today-target {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  column-gap: var(--space-3);
  row-gap: var(--space-1);
  margin: var(--space-2) 0;
}

.today-target__reps {
  margin: 0;
  font-size: 2rem;
  font-weight: 700;
  line-height: 1.1;
}

.today-target__rir {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 600;
  color: var(--color-accent);
}

.today-last {
  margin: 0;
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

/* §103/§105: gleiches gedämpfte Hinweiszeile-Muster wie .today-last, eigener Klassenname für die
   Rampe/Tagesform/Deload/Blockade-Begründung aus prescribeSession. */
.today-prescription-why {
  margin: 0 0 var(--space-1);
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

/* Batch 13 (catchier): .section-title/.section-title__icon sind jetzt globale Utilities in
   base.css (dritte Nutzstelle war MoreView.vue) - hier keine lokale Kopie mehr. */

.today-next {
  padding: var(--space-4);
  margin: var(--space-2) 0;
}

.today-next__label {
  display: block;
}

.today-next__title {
  margin: var(--space-1) 0 0;
}

.today-timeline {
  margin-bottom: var(--space-4);
  padding: var(--space-3) var(--space-4);
}

.today-timeline__list {
  display: flex;
  justify-content: space-between;
  gap: var(--space-1);
  margin: 0;
  padding: 0;
  list-style: none;
}

.today-timeline__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-1);
}

/* Same dot pattern as .block-progress__dot in TrainingView.vue (Batch 1), reused here per
   Batch-4-Umsetzungsplan Punkt 1 instead of a second implementation of the same idea. */
.today-timeline__dot {
  width: 8px;
  height: 8px;
  border-radius: var(--radius-pill);
  background: var(--color-border);
}

.today-timeline__dot--done {
  background: var(--color-accent);
}

.today-timeline__dot--current {
  background: transparent;
  border: 2px solid var(--color-accent);
}

.today-timeline__time {
  font-size: 0.75rem;
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
}

.today-quickstats {
  margin-top: var(--space-6);
}

.today-quickstats__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
  gap: var(--space-2);
}

.today-quickstats__tile {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-3);
}

.today-quickstats__value {
  font-size: var(--font-size-xl);
}

.today-quickstats__delta {
  display: flex;
  align-items: center;
  gap: 2px;
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

.today-quickstats__delta-arrow {
  width: 11px;
  height: 11px;
  flex-shrink: 0;
}

.today-quickstats__delta--positive {
  color: var(--color-success);
}

.today-quickstats__delta--negative {
  color: var(--color-danger);
}

.today-week {
  margin-top: var(--space-6);
  padding: var(--space-4);
}

/* Batch 13 (catchier): Krone auf dem Bestwert-Tag der Woche (Mockup-Brief Seite 1), --color-gold
   war seit Batch 2 im Token-System reserviert, hier der zweite echte Einsatzort nach dem
   Streak-Meilenstein-Badge. */
.today-week__crown {
  position: absolute;
  top: -2px;
  left: 50%;
  transform: translateX(-50%);
  width: 14px;
  height: 14px;
  color: var(--color-gold);
}

.today-week__days {
  display: flex;
  justify-content: space-between;
  gap: var(--space-1);
}

.today-week__day {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-1);
  padding-top: var(--space-3);
}

.today-week__day--today .today-week__day-label {
  color: var(--color-accent);
  font-weight: var(--font-weight-semibold);
}

.today-week__day-points {
  font-size: 0.7rem;
  font-variant-numeric: tabular-nums;
}

.today-week__day-label {
  font-size: 0.7rem;
  color: var(--color-text-muted);
}

.today-week__goal {
  margin: var(--space-3) 0 var(--space-1);
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

.today-week__goal-bar {
  height: 8px;
  border-radius: var(--radius-pill);
  background: var(--color-border);
  overflow: hidden;
}

.today-week__goal-fill {
  height: 100%;
  background: var(--color-accent);
  transition: width 200ms ease-out;
}

@media (prefers-reduced-motion: reduce) {
  .today-week__goal-fill {
    transition: none;
  }
}

button {
  margin-top: var(--space-4);
}
</style>
