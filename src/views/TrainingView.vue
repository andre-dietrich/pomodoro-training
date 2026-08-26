<script setup>
import { ref, computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { EXERCISES } from "../data/exercises.js";
import { getAll, put } from "../db/index.js";
import { useEquipmentStore } from "../stores/equipment.js";
import { usePlanStore } from "../stores/plan.js";
import { loadBenchmarksOrRedirect } from "../router/index.js";
import { getDayType, getTargetForExercise, getSetsPerBlock } from "../domain/planGenerator.js";
import { getRecommendedLoad, groupSetLogsIntoExposures, resolveStartingLoadKg } from "../domain/loadRecommendation.js";
import { getRampUpSets } from "../domain/warmup.js";
import { evaluateExercise } from "../domain/progression.js";
import { isDeloadActiveForExercise, excludeDeloadSessions } from "../domain/progress.js";
import { toLocalDateString } from "../domain/date.js";
import { getRestSeconds } from "../domain/timer.js";
import RestTimer from "../components/training/RestTimer.vue";
import SetLogger from "../components/training/SetLogger.vue";
import LoadingSpinner from "../components/LoadingSpinner.vue";
import ExerciseSteps from "../components/ExerciseSteps.vue";

const BASE_SETS_PER_BLOCK = 2;

const route = useRoute();
const router = useRouter();
const equipmentStore = useEquipmentStore();
const planStore = usePlanStore();

const exerciseId = ref(route.query.exercise ?? null);
const exercise = computed(() => EXERCISES.find((e) => e.id === exerciseId.value));
const restSeconds = computed(() => getRestSeconds(exercise.value?.movement_pattern));
const loading = ref(true);
const noBlockDue = ref(false);
const phase = ref("set"); // 'rampup' | 'set' | 'rest' | 'done'
const currentSetNumber = ref(1);
const recordedSets = ref([]);
const finalStatus = ref(null);
const rampUpSets = ref([]);
const rampUpIndex = ref(0);
// §17 design proposal: concrete next-time weight shown on the done screen, null for
// bodyweight exercises with no load field (mirrors recommendedLoadKg in TodayView.vue).
const nextRecommendedLoad = ref(null);
// §10 design proposal: first exposure to this variation (no prior SetLog for it) is shown expanded.
const firstExposure = ref(false);
// True when recommendedLoad is a guessed fallback (no load history at all for this exercise),
// not a value derived from the user's own past sets — surfaced so the user knows to adjust it.
const isEstimatedLoad = ref(false);
// §28: set true when the current exposure already qualifies for progression but the previous one
// didn't yet (evaluateExercise's progressionPending) — surfaced on the done screen instead of the
// generic TRAINING text.
const progressionPending = ref(false);

let dayType = null;
let target = null;
let recommendedLoad = null;
let existingSetLogs = [];
let nonDeloadSetLogs = [];
let setsPerBlock = BASE_SETS_PER_BLOCK;
let deloadActive = false;

const loadLabelKey = computed(() => {
  if (!exercise.value) return "training.load";
  return exercise.value.load_mode === "bodyweight_plus_load" ? "training.loadAdded" : "training.load";
});

const showLoadField = computed(() => exercise.value?.load_mode !== "bodyweight");

onMounted(async () => {
  try {
    if (!(await loadBenchmarksOrRedirect(router))) return;

    await equipmentStore.load();

    if (!exerciseId.value) {
      if (equipmentStore.data) {
        await planStore.loadToday(equipmentStore.data);
      }
      exerciseId.value = planStore.nextBlock?.exercise_id ?? null;
    }

    if (!exercise.value) {
      noBlockDue.value = true;
      return;
    }

    dayType = getDayType(new Date()) ?? "A";

    const allSetLogs = await getAll("setLogs");
    existingSetLogs = allSetLogs.filter((log) => log.exercise_id === exercise.value.id);
    firstExposure.value = !existingSetLogs.some(
      (log) => log.variation_id === exercise.value.variations[0].id
    );
    const lastLog = [...existingSetLogs].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0];
    // §17: no bodyweight-% formula, no forced mini-calibration UI — resolveStartingLoadKg's
    // equipment-minimum fallback plus the existing rampup/SetLogger flow already gives an
    // interactive probe-set adjustment.
    isEstimatedLoad.value = lastLog?.load_each_kg == null && exercise.value.progression_type === "load";
    const currentLoadKg = resolveStartingLoadKg(
      lastLog?.load_each_kg,
      exercise.value.progression_type,
      equipmentStore.data?.dumbbells,
    );

    // §55: an active deload for this exercise reduces working sets and fixes RIR to ~4. It's sticky
    // (persisted via TrainingSession.day_type "deload") for DELOAD_PARAMETERS.durationWeeks once
    // triggered, so a session mid-window doesn't re-derive it from the raw trend every time.
    const recoveryLogs = await getAll("recoveryLogs");
    const sessions = await getAll("sessions");
    deloadActive = isDeloadActiveForExercise({
      setLogs: existingSetLogs,
      exerciseId: exercise.value.id,
      recoveryLogs,
      sessions,
      now: new Date(),
    });
    target = getTargetForExercise(exercise.value, dayType, deloadActive);
    setsPerBlock = getSetsPerBlock(BASE_SETS_PER_BLOCK, deloadActive);

    // §55: deload sets must not count toward the following normal session's progression/reduction
    // evaluation (their eased RIR-4 target would trivially "qualify").
    nonDeloadSetLogs = excludeDeloadSessions(existingSetLogs, sessions);

    if (showLoadField.value && exercise.value.progression_type === "load") {
      const targetRules = {
        lowerReps: target.repRange[0],
        upperReps: target.repRange[1],
        targetRir: target.rirRange[0],
      };
      const recommendation = getRecommendedLoad({
        setLogs: nonDeloadSetLogs,
        currentLoadKg,
        movementPattern: exercise.value.movement_pattern,
        targetRules,
        equipment: equipmentStore.data?.dumbbells,
      });
      recommendedLoad = recommendation.loadKg;
    } else if (showLoadField.value) {
      recommendedLoad = currentLoadKg;
    }

    rampUpSets.value = getRampUpSets(exercise.value, recommendedLoad, equipmentStore.data?.dumbbells);
    if (rampUpSets.value.length > 0) {
      phase.value = "rampup";
    }
  } finally {
    loading.value = false;
  }
});

function nextRampUp() {
  if (rampUpIndex.value + 1 < rampUpSets.value.length) {
    rampUpIndex.value += 1;
  } else {
    phase.value = "set";
  }
}

function onSetSaved({ load, reps, rir, technique, pain }) {
  recordedSets.value.push({ load, reps, rir, technique, pain });

  // §56: significant pain stops the exercise immediately, no further sets/rest.
  if (pain === "significant") {
    finish();
    return;
  }

  if (currentSetNumber.value < setsPerBlock) {
    phase.value = "rest";
  } else {
    finish();
  }
}

function afterRest() {
  currentSetNumber.value += 1;
  phase.value = "set";
}

async function finish() {
  const sessionId = crypto.randomUUID();
  const now = new Date();

  // §35.3/§55: persist the deload as an actual day_type, not just a live calculation, so it
  // survives independently of what the raw e1RM trend says in later sessions.
  await put("sessions", {
    id: sessionId,
    date: toLocalDateString(now),
    day_type: deloadActive ? "deload" : dayType,
    scheduled_time: null,
    actual_time: now.toISOString(),
    exercise_id: exercise.value.id,
    completed: true,
  });

  const newLogs = [];
  for (const set of recordedSets.value) {
    const log = {
      id: crypto.randomUUID(),
      session_id: sessionId,
      exercise_id: exercise.value.id,
      variation_id: exercise.value.variations[0].id,
      load_each_kg: set.load ?? null,
      total_external_load_kg: set.load != null ? set.load * 2 : null,
      reps: set.reps,
      rir: set.rir,
      technique_score: set.technique,
      pain_score: set.pain,
      timestamp: now.toISOString(),
    };
    await put("setLogs", log);
    newLogs.push(log);
  }

  // §55: this session's own sets are excluded from progression evaluation too if it's itself a
  // deload session — only non-deload exposures ever feed READY_TO_PROGRESS/LOAD_REDUCTION.
  const targetRules = { lowerReps: target.repRange[0], upperReps: target.repRange[1], targetRir: target.rirRange[0] };
  const progressionLogs = deloadActive ? nonDeloadSetLogs : [...nonDeloadSetLogs, ...newLogs];
  const history = groupSetLogsIntoExposures(progressionLogs);
  const evaluation = evaluateExercise(history, targetRules);
  finalStatus.value = evaluation.status;
  progressionPending.value = evaluation.progressionPending;

  // §17 design proposal: same getRecommendedLoad call as onMounted, but seeded with this
  // session's own logs/load so the done screen can show the concrete next weight instead of
  // only a status message. bodyweight_ladder exercises (weighted push-up/pull-up etc.) progress
  // via the variation/rep ladder, not kg, so no next-weight number applies there — stays null,
  // same as pure bodyweight exercises.
  if (showLoadField.value && exercise.value.progression_type === "load") {
    const lastLoadKg = recordedSets.value.at(-1)?.load ?? recommendedLoad ?? 0;
    nextRecommendedLoad.value = getRecommendedLoad({
      setLogs: progressionLogs,
      currentLoadKg: lastLoadKg,
      movementPattern: exercise.value.movement_pattern,
      targetRules,
      equipment: equipmentStore.data?.dumbbells,
    }).loadKg;
  }

  phase.value = "done";
}

function backToToday() {
  router.push("/");
}
</script>

<template>
  <h1>{{ $t("nav.training") }}</h1>

  <LoadingSpinner v-if="loading" />

  <template v-if="!loading && exercise">
    <h2>{{ $t(`exercises.${exercise.id}.name`) }}</h2>

    <ExerciseSteps
      v-if="phase === 'rampup' || phase === 'set'"
      :exercise="exercise"
      :open="firstExposure"
    />

    <p v-if="isEstimatedLoad && (phase === 'rampup' || phase === 'set')" class="estimated-load-hint">
      {{ $t("training.estimatedLoadHint") }}
    </p>

    <template v-if="phase === 'rampup'">
      <div class="rampup-card card">
        <span class="rampup-card__label">
          {{ $t("training.rampup.label", { number: rampUpIndex + 1, total: rampUpSets.length }) }}
        </span>
        <span class="rampup-card__value">
          <template v-if="rampUpSets[rampUpIndex].kind === 'percentLoad'">
            {{ $t("training.rampup.loadReps", { load: rampUpSets[rampUpIndex].loadKg, reps: rampUpSets[rampUpIndex].reps }) }}
          </template>
          <template v-else-if="rampUpSets[rampUpIndex].kind === 'prep'">
            {{
              $t("training.rampup.prepReps", {
                prep: $t(`training.rampup.prep.${rampUpSets[rampUpIndex].prepKey}`),
                reps: rampUpSets[rampUpIndex].reps,
              })
            }}
          </template>
          <template v-else>
            {{
              $t("training.rampup.targetLightReps", {
                exercise: $t(`exercises.${exercise.id}.name`),
                reps: rampUpSets[rampUpIndex].reps,
              })
            }}
          </template>
        </span>
      </div>
      <button type="button" class="btn" @click="nextRampUp">{{ $t("training.continue") }}</button>
    </template>

    <SetLogger
      v-else-if="phase === 'set'"
      :key="currentSetNumber"
      :set-number="currentSetNumber"
      :recommended-load="showLoadField ? recommendedLoad : null"
      :load-label-key="loadLabelKey"
      :target-reps="target.repRange"
      :target-rir="target.rirRange"
      @save="onSetSaved"
    />

    <template v-else-if="phase === 'rest'">
      <p>{{ $t("training.rest") }}</p>
      <RestTimer :seconds="restSeconds" @done="afterRest" />
      <button type="button" class="btn" @click="afterRest">{{ $t("training.continue") }}</button>
    </template>

    <template v-else-if="phase === 'done'">
      <h3>{{ $t("training.done.title") }}</h3>
      <p v-if="nextRecommendedLoad !== null" class="done-next-load">
        {{ $t("training.done.nextLoad", { load: nextRecommendedLoad }) }}
      </p>
      <p class="done-status">
        {{ $t(progressionPending ? "training.done.progressionPending" : `training.done.${finalStatus}`) }}
      </p>
      <button type="button" class="btn" @click="backToToday">{{ $t("training.done.back") }}</button>
    </template>
  </template>

  <template v-else-if="!loading && noBlockDue">
    <p>{{ $t("training.noBlockDue") }}</p>
    <button type="button" class="btn" @click="backToToday">{{ $t("training.done.back") }}</button>
  </template>
</template>

<style scoped>
button {
  margin-top: var(--space-4);
}

/* Same muted-caption pattern as .today-last in TodayView.vue. */
.estimated-load-hint {
  margin: 0 0 var(--space-2);
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

/* Same card pattern as RestTimer (.rest-timer) — reused here instead of a new component. */
.rampup-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3);
}

.rampup-card__label {
  color: var(--color-text-muted);
  font-size: 0.85rem;
}

.rampup-card__value {
  font-size: 1.5rem;
  font-variant-numeric: tabular-nums;
}

/* Same "big number, small status" pattern as .today-target__reps/__rir in TodayView.vue. */
.done-next-load {
  margin: var(--space-2) 0 0;
  font-size: 2rem;
  font-weight: 700;
  line-height: 1.1;
}

.done-status {
  margin: 0;
  font-size: 0.85rem;
  color: var(--color-text-muted);
}
</style>
