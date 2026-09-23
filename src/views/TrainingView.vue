<script setup>
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter, onBeforeRouteLeave } from "vue-router";
import { EXERCISES } from "../data/exercises.js";
import { useEquipmentStore } from "../stores/equipment.js";
import { usePlanStore } from "../stores/plan.js";
import { useTrainingLogStore } from "../stores/trainingLog.js";
import { useAthleteStore } from "../stores/athlete.js";
import { useGamificationStore } from "../stores/gamification.js";
import { BASE_SETS_PER_BLOCK } from "../domain/planGenerator.js";
import { getRecommendedLoad, groupSetLogsIntoExposures } from "../domain/loadRecommendation.js";
import { evaluateExercise, isValidSet } from "../domain/progression.js";
import {
  getE1RMTotalTrendPoints,
  getExerciseTrendSlopePerWeek,
  getPersonalRecords,
} from "../domain/progress.js";
import { trendConfidence } from "../domain/metrics.js";
import { formatKg, formatDelta, formatDecimal } from "@/lib/format.js";
import { confidenceKey } from "@/lib/confidenceKey.js";
import RestTimer from "../components/training/RestTimer.vue";
import SetLogger from "../components/training/SetLogger.vue";
import ExerciseSheet from "../components/training/ExerciseSheet.vue";
import LoadingSpinner from "../components/LoadingSpinner.vue";
import BlockDots from "../components/BlockDots.vue";
import EmptyState from "../components/EmptyState.vue";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@/components/ui/collapsible";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { BookOpen, CircleCheck, TriangleAlert, Info, Trophy, ChevronDown, Dumbbell } from "@lucide/vue";

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();
const equipmentStore = useEquipmentStore();
const planStore = usePlanStore();
const trainingLog = useTrainingLogStore();
const athleteStore = useAthleteStore();
const gamificationStore = useGamificationStore();
const { toast } = useToast();

const exerciseId = ref(route.query.exercise ?? null);
const exercise = computed(() => EXERCISES.find((e) => e.id === exerciseId.value));
// §103/§105: no longer a plain getRestSeconds(pattern) computed - prescribeSession folds in
// strength-level pause mapping (§103) and Tagesform LOW (§105), set once in onMounted once the
// athlete/deload/load-status inputs it needs are known (see planStore.resolveSessionPlan in
// onMounted, which calls prescribeSession).
const restSeconds = ref(150);
// §103/§105: reasons prescribeSession returned for the CURRENT display vorgabe (rampIn/readiness/
// deload/blockedBy) - shown as a muted "why" line under the exercise name, same pattern as
// warmupReasons below but for the prescription itself instead of the warm-up.
const prescriptionReasons = ref([]);
const loading = ref(true);
const noBlockDue = ref(false);
const phase = ref("set"); // 'rampup' | 'set' | 'rest' | 'done'
const currentSetNumber = ref(1);
const recordedSets = ref([]);
const finalStatus = ref(null);
const rampUpSets = ref([]);
const rampUpIndex = ref(0);
// §104: tier/reasons of the adaptive warm-up plan, shown as a label + muted "why" line on the
// ramp-up card and persisted into the session's prescription (Task 3's startSession call below).
const warmupTier = ref(null);
const warmupReasons = ref([]);
// §17 design proposal: concrete next-time weight shown on the done screen, null for
// bodyweight exercises with no load field (mirrors recommendedLoadKg in TodayView.vue).
const nextRecommendedLoad = ref(null);
// §10 design proposal: first exposure to this variation (no prior SetLog for it) - the
// ExerciseSheet opens once by itself (spec §3.1).
const firstExposure = ref(false);
const exerciseSheetOpen = ref(false);
// True when recommendedLoad is a guessed fallback (no load history at all for this exercise),
// not a value derived from the user's own past sets — surfaced so the user knows to adjust it.
const isEstimatedLoad = ref(false);
// §28: set true when the current exposure already qualifies for progression but the previous one
// didn't yet (evaluateExercise's progressionPending) — surfaced on the done screen instead of the
// generic TRAINING text.
const progressionPending = ref(false);
// Vergleichs-Logging (Redesign-Plan Batch 2): letzte Leistung + e1RM-Verlauf für SetLogger's
// "Letztes Mal"-Zeile/Sparkline, rein kosmetisch - siehe SetLogger.vue.
const previousSet = ref(null); // { load, reps, rir } | null
const trendPoints = ref([]);
// Nach finish() neu berechnet (schließt die gerade geloggten Sätze mit ein) für den Done-Screen.
const doneTrendPoints = ref([]);
const doneTrendSlope = ref(null);
const doneTrendConfidence = ref(null);
const deloadReason = ref(null); // "FATIGUE" | "JOINT_PAIN" | null
// §65/§66/§68: neuer PR nur bei gültigen (Technik/Schmerz) Sätzen dieser regulären Trainingseinheit,
// nie gleichzeitig mit Lastreduktion/Schmerz-Pause. { load, reps } | { load: null, reps } | null.
const newRecordSet = ref(null);
// §63/§78: current rung of the bodyweight difficulty ladder for this session - defaults to the
// sole variation for "load" exercises, resolved/possibly bumped in onMounted for bodyweight_ladder.
const currentVariation = ref(null);
// §63/§78: READY_TO_PROGRESS at the top rung (rank 5) has no harder variation to switch to - shown
// instead of a silent no-op.
const maxDifficultyReached = ref(false);
// Task 3 fix round 1: reentrancy guard around onSetSaved's persistence awaits (startSession/logSet)
// - disables SetLogger's confirm button for that whole window so a double-tap can't fire a second
// save while the first is still in flight (which would otherwise race trainingLog.logSet's
// in-memory set_index computation, or start a second session). Stays true through finish() too,
// since phase is still "set" (SetLogger still mounted) until finish() sets phase to "done".
const saving = ref(false);
// Task 3 fix round 1: user-facing message when startSession/logSet rejects - cleared on the next
// successful save, left in place (with phase unchanged) so the user can just retry.
const saveError = ref(null);
// §103/§105: the (possibly ramp/readiness-adjusted) display prescription - reactive because the
// set header and the rest screen's "next set" line render from it.
const target = ref(null); // { repRange, rirRange }
const setsPerBlock = ref(BASE_SETS_PER_BLOCK);
// Spec §4.2 leave-confirm: set once the user confirmed the AlertDialog, so the retried navigation
// passes the route guard below.
const leaveDialogOpen = ref(false);
let leaveConfirmed = false;
let pendingLeavePath = null;

let dayType = null;
// §105 Punkt 4: die reinen Basis-Bewertungsregeln (aus getTargetForExercise, NIE aus `target`/
// prescribeSession's display) - für die Lastempfehlung und evaluateExercise/finish() im gesamten
// Verlauf dieser Einheit dieselbe Referenz.
let targetRules = null;
let recommendedLoad = null;
let existingSetLogs = [];
let nonDeloadSetLogs = [];
let deloadActive = false;
// Task 3: session is started lazily on the first saved set (not upfront in onMounted), so a set
// is never lost if the app closes before any set is recorded. `newLogs` collects the store's
// return value from each `logSet` call, in save order, for finish()'s progression evaluation.
let sessionId = null;
let newLogs = [];
// §7/§78: whether added-weight equipment (vest/backpack) is available - set once in onMounted,
// reused in finish() so the done-screen "next load" preview also covers the bodyweight_ladder +
// added-weight path (which progresses added_load_kg exactly like a "load" exercise, see below).
let hasAddedWeightEquipment = false;

const loadLabelKey = computed(() => {
  if (!exercise.value) return "training.load";
  return exercise.value.load_mode === "bodyweight_plus_load" ? "training.loadAdded" : "training.load";
});

const showLoadField = computed(() => exercise.value?.load_mode !== "bodyweight");

// §103/§105: gleiches "Warum"-Muster wie training.warmup.why, aber für prescribeSession's eigene
// Gründe (Rampe/Tagesform/Deload/Blockade) statt der Warm-up-Begründung.
const prescriptionWhyText = computed(() => {
  if (prescriptionReasons.value.length === 0) return null;
  return t("training.prescriptionWhy", { reasons: prescriptionReasons.value.map((key) => t(key)).join(" · ") });
});

// Spec §4.2: the estimated-load and max-difficulty hints are merged into ONE info Alert.
const hintTexts = computed(() => {
  const hints = [];
  if (isEstimatedLoad.value) hints.push(t("training.estimatedLoadHint"));
  if (maxDifficultyReached.value) hints.push(t("training.maxDifficultyReached"));
  return hints;
});

const variationName = computed(() => {
  if (!exercise.value || exercise.value.variations.length <= 1) return null;
  const key = currentVariation.value?.nameKey;
  return key ? t(key) : null;
});

// Mockup-Brief 2026-08-28, Designer-Vorschlag Batch 1 Abschnitt 5: Datenquelle planStore.blocks
// (reine Anzeige, keine neue Logik) - Index des aktuell aktiven Blocks für "Einheit n von N".
const blockIndex = computed(() => planStore.blocks.findIndex((b) => b.exercise_id === exerciseId.value));
const totalBlocks = computed(() => planStore.blocks.length);

// The load the next working set starts from: whatever the user actually lifted last set (they may
// have adjusted the recommendation), else the recommendation itself.
const currentLoad = computed(() => {
  if (!showLoadField.value) return null;
  return recordedSets.value.at(-1)?.load ?? recommendedLoad;
});

const rampUpValueText = computed(() => {
  const step = rampUpSets.value[rampUpIndex.value];
  if (!step || !exercise.value) return "";
  if (step.kind === "percentLoad") {
    return t("training.rampup.loadReps", { load: formatKg(step.loadKg, locale.value), reps: step.reps });
  }
  if (step.kind === "prep") {
    return t("training.rampup.prepReps", { prep: t(`training.rampup.prep.${step.prepKey}`), reps: step.reps });
  }
  return t("training.rampup.targetLightReps", { exercise: t(`exercises.${exercise.value.id}.name`), reps: step.reps });
});

const nextSetText = computed(() => {
  if (!target.value) return null;
  const [min, max] = target.value.repRange;
  const load = currentLoad.value;
  const targetText =
    load != null
      ? t("training.loadTimesRange", { load: formatKg(load, locale.value), min, max })
      : t("training.repsRange", { min, max });
  return t("training.rest.nextSet", { target: targetText });
});

onMounted(async () => {
  try {
    // §103/§104: profileStore isn't otherwise loaded on a direct/deep-link visit to this view
    // (unlike Today/Progress/etc.), so athleteStore.profile below would silently fall back to the
    // empty profile (age null, readiness UNKNOWN) without this - ensure() loads profile, equipment
    // AND trainingLog together (Promise.all), so it replaces the separate equipmentStore.load()
    // call that used to be here. Note equipmentStore.load() itself is NOT memoized (unlike
    // trainingLog.load()), so it must not be called a second time below - equipmentStore.data is
    // already populated by ensure() by the time it's read just after this. The router guard
    // (requiresBaseline on this route, see src/router/index.js) already guarantees at least one
    // benchmark exists before this view is ever reached, replacing the old loadBenchmarksOrRedirect.
    await athleteStore.ensure();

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

    // Final-Review I2: Variante, Deload, Basis-Bewertungsregeln, Lastempfehlung, Status und
    // Vorgabe kommen aus demselben Resolver wie die "Nächste Einheit"-Karte auf Heute.
    const plan = await planStore.resolveSessionPlan(exercise.value.id, { now: new Date() });
    dayType = plan.dayType;
    deloadActive = plan.deloadActive;
    deloadReason.value = plan.deloadReason;
    // §105 Punkt 4: die reinen Basis-Bewertungsregeln - dieselbe Referenz für SetLogger-Warnungen,
    // Lastempfehlung und finish()'s Progressionsauswertung.
    targetRules = plan.evaluationRules;
    hasAddedWeightEquipment = plan.hasAddedWeightEquipment;
    currentVariation.value = plan.variation;
    maxDifficultyReached.value = plan.maxDifficultyReached;

    // §31: alles Weitere ist auf currentVariation.id bezogen - eine frisch gewechselte Sprosse
    // startet ohne Historie (firstExposure/previousSet/trendPoints).
    existingSetLogs = plan.variationSetLogs;
    nonDeloadSetLogs = plan.nonDeloadSetLogs;
    firstExposure.value = existingSetLogs.length === 0;
    const lastLog = plan.lastPerformance;
    previousSet.value = lastLog ? { load: lastLog.load_each_kg, reps: lastLog.reps, rir: lastLog.rir } : null;
    trendPoints.value = getE1RMTotalTrendPoints(existingSetLogs, exercise.value);
    isEstimatedLoad.value = plan.isEstimatedLoad;
    recommendedLoad = plan.recommendedLoad;

    // §103/§105: `target`/`setsPerBlock`/`restSeconds` sind die (evtl. angepasste) Anzeige-Vorgabe.
    const prescription = plan.prescription;
    target.value = { repRange: prescription.display.repRange, rirRange: prescription.display.rirRange };
    setsPerBlock.value = prescription.display.sets;
    restSeconds.value = prescription.display.restSeconds;
    prescriptionReasons.value = prescription.reasons;

    const warmupPlan = plan.warmup;
    rampUpSets.value = warmupPlan.steps;
    warmupTier.value = warmupPlan.tier;
    warmupReasons.value = warmupPlan.reasons;
    if (rampUpSets.value.length > 0) {
      phase.value = "rampup";
    }
    // §10 design proposal / spec §3.1: the execution guide opens once by itself on the first
    // exposure of this variation, afterwards only via the "Ausführung" button.
    if (firstExposure.value) exerciseSheetOpen.value = true;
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

// Spec §4.2: "Aufwärmen überspringen" skips ALL remaining ramp-up sets at once.
function skipWarmup() {
  phase.value = "set";
}

async function onSetSaved({ load, reps, rir, technique, pain }) {
  // Task 3 fix round 1: reentrancy guard. SetLogger's confirm button is also disabled while
  // `saving` is true, but this is the authoritative guard - the button's `:disabled` binding is
  // only a UI convenience, not something this handler may rely on for correctness. Fix round 2:
  // released in the outer `finally` below so it's cleared no matter how the function exits
  // (success, a startSession/logSet failure, or finish() itself rejecting) - resetting it only
  // after a successful `await finish()` left the button permanently disabled with no way to retry
  // if finish() ever threw (e.g. a completeSession IndexedDB error).
  if (saving.value) return;
  saving.value = true;

  try {
    let log;
    try {
      // Task 3 (§33/§35.3/§35.4): session is started on the first saved set (not upfront), and
      // each set is persisted immediately with its own timestamp instead of being batched in
      // finish() - so nothing is lost if the app closes mid-exercise. logSet's set_index derives
      // from the in-memory array before its own `put`, so these calls must run sequentially - the
      // `saving` guard above is what makes that true (onSetSaved can otherwise be re-entered by a
      // second tap while the first save's awaits are still pending).
      if (!sessionId) {
        sessionId = await trainingLog.startSession({
          exercise_id: exercise.value.id,
          day_type: deloadActive ? "deload" : dayType,
          prescription: {
            sets: setsPerBlock.value,
            repRange: target.value.repRange,
            rirRange: target.value.rirRange,
            restSeconds: restSeconds.value,
            warmupTier: warmupTier.value,
            // §103/§105: Warm-up-Begründung (§104) + prescribeSession's eigene Gründe (Rampe/
            // Tagesform/Deload/Blockade), in dieser Reihenfolge - beides sind bereits fertige
            // i18n-Keys.
            reasons: [...warmupReasons.value, ...prescriptionReasons.value],
          },
        });
      }

      log = await trainingLog.logSet(sessionId, {
        exercise_id: exercise.value.id,
        variation_id: currentVariation.value.id,
        load_each_kg: load ?? null,
        // Task 8 ruling: only "external_each_hand" (one dumbbell per hand) doubles the per-hand load;
        // external_total/bodyweight_plus_load already enter the total as-is.
        total_external_load_kg: load != null ? load * (exercise.value.load_mode === "external_each_hand" ? 2 : 1) : null,
        reps,
        rir,
        technique_score: technique,
        pain_score: pain,
      });
    } catch (err) {
      // §33: leave `phase`/`recordedSets` untouched on failure so the user can just retry the
      // same set - `recordedSets`/`newLogs` are only appended to once the persistence above
      // succeeded.
      console.error("Failed to save set", err);
      saveError.value = t("training.saveError");
      return;
    }

    saveError.value = null;
    newLogs.push(log);
    recordedSets.value.push({ load, reps, rir, technique, pain });

    // §56: severe pain (Pain>=5) stops the exercise immediately, no further sets/rest - same as
    // reaching the last planned set, both end the exposure via finish().
    const isLastSet = currentSetNumber.value >= setsPerBlock.value;
    if (pain === "severe" || isLastSet) {
      try {
        await finish();
      } catch (err) {
        // Task 3 fix round 2: finish() only sets phase.value = "done" at its very end, so a
        // thrown error (e.g. trainingLog.completeSession rejecting) leaves phase at "set" already
        // - just surface it the same way a save failure is surfaced, so the user isn't stuck with
        // a silently-broken done screen and can retry (the outer `finally` re-enables the button).
        console.error("Failed to complete session", err);
        saveError.value = t("training.saveError");
      }
      return;
    }

    phase.value = "rest";
  } finally {
    saving.value = false;
  }
}

function afterRest() {
  currentSetNumber.value += 1;
  phase.value = "set";
}

async function finish() {
  // Task 3: session + all its sets are already persisted incrementally (startSession/logSet in
  // onSetSaved) - finish() just marks the session complete. Guard against sessionId being null,
  // which should not happen (finish() is only reached after onSetSaved records at least one set)
  // but would otherwise be a no-op session lookup anyway.
  if (sessionId) {
    await trainingLog.completeSession(sessionId);
  }

  // §55: this session's own sets are excluded from progression evaluation too if it's itself a
  // deload session — only non-deload exposures ever feed READY_TO_PROGRESS/LOAD_REDUCTION.
  // §105 Punkt 4: `targetRules` (module scope, set in onMounted) sind die Basis-Bewertungsregeln,
  // nicht `target` (die evtl. angepasste Anzeige-Vorgabe).
  const progressionLogs = deloadActive ? nonDeloadSetLogs : [...nonDeloadSetLogs, ...newLogs];
  const history = groupSetLogsIntoExposures(progressionLogs);
  const evaluation = evaluateExercise(history, targetRules);
  finalStatus.value = evaluation.status;
  progressionPending.value = evaluation.progressionPending;

  // §37/§41 (Final-Review I3): Gesamtlast-e1RM wie Verlauf/Prognose - §50/§92: derselbe Trend wie in ProgressView, aber inkl. der gerade geloggten Sätze - progressionLogs
  // schließt deload-eigene Sätze bereits konsistent aus (s.o.), genau wie isDeloadActiveForExercise es tut.
  doneTrendPoints.value = getE1RMTotalTrendPoints(progressionLogs, exercise.value);
  doneTrendSlope.value = getExerciseTrendSlopePerWeek(doneTrendPoints.value);
  doneTrendConfidence.value = trendConfidence(doneTrendPoints.value.length);

  // §65/§66: PR-Banner nur bei gültigen Sätzen (isValidSet, wie schon getPersonalRecords selbst
  // filtert) und nie zusammen mit Lastreduktion/Schmerz-Pause - Safety sticht immer PR.
  newRecordSet.value = null;
  const blockedBySafety = evaluation.status === "LOAD_REDUCTION_RECOMMENDED" || evaluation.status === "PAUSED_PAIN";
  if (!blockedBySafety) {
    const prevRecord = getPersonalRecords(nonDeloadSetLogs)[exercise.value.id];
    const prevLoad = prevRecord?.maxLoadKg ?? null;
    const prevReps = prevRecord?.maxReps ?? 0;
    const validSets = recordedSets.value.filter((s) => isValidSet({ technique: s.technique, pain: s.pain }));

    const loadRecordSet = validSets.find((s) => s.load != null && (prevLoad == null || s.load > prevLoad));
    if (loadRecordSet) {
      newRecordSet.value = { load: loadRecordSet.load, reps: loadRecordSet.reps };
    } else {
      const repsRecordSet = validSets.reduce(
        (best, s) => (s.reps > prevReps && (!best || s.reps > best.reps) ? s : best),
        null,
      );
      if (repsRecordSet) newRecordSet.value = { load: null, reps: repsRecordSet.reps };
    }
  }
  // Spec §4.2: the PR moment is celebrated exactly once, here on the done screen (gold badge +
  // this toast + a few confetti pieces) - never per set.
  if (newRecordSet.value) {
    toast({ title: t("training.done.newRecord"), description: newRecordText.value, variant: "success" });
  }

  // §17 design proposal: same getRecommendedLoad call as planStore.resolveSessionPlan, but seeded with this
  // session's own logs/load so the done screen can show the concrete next weight instead of
  // only a status message. bodyweight_ladder exercises without added-weight equipment progress via
  // the variation/rep ladder instead (§63/§78, see done-status text below), not kg, so no
  // next-weight number applies there — stays null, same as pure bodyweight exercises.
  if (
    showLoadField.value &&
    (exercise.value.progression_type === "load" ||
      (exercise.value.progression_type === "bodyweight_ladder" && hasAddedWeightEquipment))
  ) {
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

  // Spec §4.2: XP are awarded at the end of a unit (weekly dedup lives in the store), never on
  // MoreView mount. A failure here must not take the done screen down with it.
  try {
    await gamificationStore.awardPendingXp({ now: new Date() });
  } catch (err) {
    console.error("Failed to award XP", err);
  }
}

function backToToday() {
  router.push("/");
}

// Spec §4.2 / Task 23 ruling: FlowLayout's close button just navigates to "/" - this guard intercepts
// any navigation away while a unit is half-done (sets saved, not finished) and asks first. Saved sets
// stay persisted either way (Task 3 per-set persistence); the session simply remains incomplete.
onBeforeRouteLeave((to) => {
  if (leaveConfirmed || recordedSets.value.length === 0 || phase.value === "done") return true;
  pendingLeavePath = to.fullPath;
  leaveDialogOpen.value = true;
  return false;
});

function confirmLeave() {
  leaveConfirmed = true;
  leaveDialogOpen.value = false;
  router.push(pendingLeavePath ?? "/");
}

const newRecordText = computed(() => {
  if (!newRecordSet.value) return null;
  return newRecordSet.value.load != null
    ? t("training.done.newRecordLoad", { load: formatKg(newRecordSet.value.load, locale.value), reps: newRecordSet.value.reps })
    : t("training.done.newRecordReps", { reps: newRecordSet.value.reps });
});

// Spec §4.2 done: today's result is the dominant element - "20 kg × 10, 9" (same load throughout),
// "20 kg × 10, 22 kg × 9" (load changed between sets) or "10, 9 Wdh" (no load).
const resultText = computed(() => {
  const sets = recordedSets.value;
  if (sets.length === 0) return "";
  const repsList = sets.map((s) => s.reps).join(", ");
  if (sets.every((s) => s.load == null)) return t("training.done.resultReps", { reps: repsList });
  const firstLoad = sets[0].load;
  if (sets.every((s) => s.load === firstLoad)) {
    return t("training.done.resultLoad", { load: formatKg(firstLoad, locale.value), reps: repsList });
  }
  return sets
    .map((s) =>
      s.load != null
        ? t("training.done.resultLoad", { load: formatKg(s.load, locale.value), reps: s.reps })
        : t("training.done.resultReps", { reps: s.reps }),
    )
    .join(", ");
});

const statusText = computed(() => {
  if (progressionPending.value) return t("training.status.progressionPending");
  return finalStatus.value ? t(`training.status.${finalStatus.value}`) : null;
});

const comparisonText = computed(() => {
  const previous = previousSet.value?.load;
  const current = recordedSets.value.at(-1)?.load;
  if (previous == null || current == null) return null;
  return t("training.done.comparison", {
    previous: formatKg(previous, locale.value),
    current: formatKg(current, locale.value),
    delta: formatDelta(current - previous, locale.value, "kg"),
  });
});

const doneTrendText = computed(() => {
  if (doneTrendSlope.value == null) return null;
  const slope = t("progress.trend.slope", {
    sign: doneTrendSlope.value >= 0 ? "+" : "",
    value: formatDecimal(doneTrendSlope.value, locale.value, { decimals: 2 }),
  });
  return doneTrendConfidence.value ? `${slope} (${t(confidenceKey(doneTrendConfidence.value))})` : slope;
});

const deloadReasonKey = computed(() => {
  if (deloadReason.value === "FATIGUE") return "benchmark.deload.textFatigue";
  if (deloadReason.value === "JOINT_PAIN") return "benchmark.deload.textJointPain";
  return "benchmark.deload.text";
});

// §55: ein flacher/negativer Trend während einer aktiven Deload-Phase ist planmäßig - dieselbe
// Deload-Erklärung wie in TodayView statt einer isoliert wirkenden Minus-Zahl (Redesign-Plan Batch 2).
const showTrendInDeloadAdvisory = computed(() => deloadActive && doneTrendSlope.value != null && doneTrendSlope.value <= 0);

const CONFETTI_PIECES = 10;
</script>

<template>
  <LoadingSpinner v-if="loading" />

  <div v-else-if="exercise" class="flex flex-col gap-5">
    <!-- Spec §4.2 top bar (below FlowLayout's close button): unit progress + execution guide. -->
    <div class="flex items-center justify-between gap-3">
      <div v-if="blockIndex !== -1" class="flex flex-col gap-1.5">
        <p class="text-sm font-medium">{{ $t("training.unitOf", { n: blockIndex + 1, total: totalBlocks }) }}</p>
        <BlockDots :total="totalBlocks" :current="phase === 'done' ? blockIndex + 1 : blockIndex" />
      </div>
      <span v-else />
      <Button type="button" variant="ghost" size="sm" @click="exerciseSheetOpen = true">
        <BookOpen class="h-4 w-4" aria-hidden="true" />
        {{ $t("training.execution") }}
      </Button>
    </div>

    <div class="flex flex-col items-start gap-1.5">
      <h1 class="text-lg font-semibold leading-tight">{{ $t(`exercises.${exercise.id}.name`) }}</h1>
      <Badge v-if="variationName" variant="secondary">{{ variationName }}</Badge>
      <!-- §103/§105: nur sichtbar, wenn prescribeSession Rampe/Tagesform/Deload/Blockade angewendet hat. -->
      <p v-if="prescriptionWhyText && (phase === 'rampup' || phase === 'set')" class="text-sm text-muted-foreground">
        {{ prescriptionWhyText }}
      </p>
    </div>

    <Alert v-if="hintTexts.length > 0 && (phase === 'rampup' || phase === 'set')" variant="info">
      <template #icon><Info /></template>
      <AlertDescription>
        <p v-for="hint in hintTexts" :key="hint">{{ hint }}</p>
      </AlertDescription>
    </Alert>

    <template v-if="phase === 'rampup'">
      <Card>
        <CardContent class="flex flex-col gap-3 p-5">
          <p class="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {{ $t("training.rampup.label", { number: rampUpIndex + 1, total: rampUpSets.length }) }}
            <template v-if="warmupTier"> · {{ $t(`training.warmup.tier.${warmupTier.toLowerCase()}`) }}</template>
          </p>
          <p class="metric-value text-xl">{{ rampUpValueText }}</p>
          <p v-if="warmupReasons.length > 0" class="text-sm text-muted-foreground">
            {{ $t("training.warmup.why", { reasons: warmupReasons.map((key) => $t(key)).join(", ") }) }}
          </p>
          <Button type="button" size="lg" class="mt-2 w-full" @click="nextRampUp">{{ $t("training.rampup.done") }}</Button>
          <Button type="button" variant="ghost" class="w-full" @click="skipWarmup">{{ $t("training.warmup.skipAll") }}</Button>
        </CardContent>
      </Card>
    </template>

    <template v-else-if="phase === 'set'">
      <SetLogger
        :key="currentSetNumber"
        :set-number="currentSetNumber"
        :total-sets="setsPerBlock"
        :recommended-load="currentLoad"
        :show-load="showLoadField"
        :load-label-key="loadLabelKey"
        :equipment="equipmentStore.data?.dumbbells ?? null"
        :target-reps="target.repRange"
        :target-rir="target.rirRange"
        :evaluation-rules="targetRules"
        :previous-set="previousSet"
        :trend-points="trendPoints"
        :saving="saving"
        @save="onSetSaved"
      />
      <p v-if="saveError" class="text-sm text-[var(--color-danger)]" role="alert">{{ saveError }}</p>
    </template>

    <template v-else-if="phase === 'rest'">
      <p class="text-center text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {{ $t("training.rest.title") }}
      </p>
      <RestTimer :seconds="restSeconds" :next-set-text="nextSetText" @done="afterRest" />
    </template>

    <template v-else-if="phase === 'done'">
      <div class="relative flex flex-col items-center gap-2 pt-2 text-center">
        <div v-if="newRecordSet" class="confetti" aria-hidden="true">
          <span v-for="i in CONFETTI_PIECES" :key="i" class="confetti__piece" :style="{ '--i': i }" />
        </div>
        <CircleCheck class="check-pop h-12 w-12 text-[var(--color-success)]" aria-hidden="true" />
        <h2 class="text-lg font-semibold">{{ $t("training.done.title") }}</h2>
        <p class="metric-value text-2xl leading-tight">{{ resultText }}</p>
        <Badge v-if="newRecordSet" variant="gold" class="text-sm">
          <Trophy class="h-4 w-4" aria-hidden="true" />
          {{ $t("training.done.newRecord") }}
        </Badge>
        <p v-if="statusText" class="text-base">{{ statusText }}</p>
      </div>

      <Card v-if="nextRecommendedLoad !== null && finalStatus !== 'PAUSED_PAIN'">
        <CardContent class="flex items-center justify-between gap-3 p-5">
          <p class="text-sm text-muted-foreground">{{ $t("training.done.nextTime") }}</p>
          <p class="metric-value text-lg">{{ formatKg(nextRecommendedLoad, locale) }}</p>
        </CardContent>
      </Card>

      <Collapsible>
        <CollapsibleTrigger as-child>
          <Button type="button" variant="ghost" class="done-details-trigger w-full justify-between">
            {{ $t("training.done.details") }}
            <ChevronDown class="h-4 w-4 transition-transform" aria-hidden="true" />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent class="flex flex-col gap-3 pt-2">
          <p v-if="newRecordText" class="text-sm">{{ $t("training.done.recordDetail", { record: newRecordText }) }}</p>
          <p v-if="comparisonText" class="text-sm tabular-nums">{{ comparisonText }}</p>
          <Alert v-if="showTrendInDeloadAdvisory" variant="warning">
            <template #icon><TriangleAlert /></template>
            <AlertTitle>{{ $t("benchmark.deload.title") }}</AlertTitle>
            <AlertDescription>{{ $t(deloadReasonKey) }}</AlertDescription>
          </Alert>
          <p v-else class="text-sm text-muted-foreground">{{ doneTrendText ?? $t("progress.notEnoughData") }}</p>
        </CollapsibleContent>
      </Collapsible>

      <Button type="button" size="lg" class="w-full" @click="backToToday">{{ $t("training.done.back") }}</Button>
    </template>

    <ExerciseSheet v-model:open="exerciseSheetOpen" :exercise="exercise" :variation="currentVariation" />

    <AlertDialog v-model:open="leaveDialogOpen">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{{ $t("training.leave.title") }}</AlertDialogTitle>
          <AlertDialogDescription>{{ $t("training.leave.body") }}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{{ $t("training.leave.cancel") }}</AlertDialogCancel>
          <AlertDialogAction @click="confirmLeave">{{ $t("training.leave.confirm") }}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>

  <EmptyState
    v-else-if="noBlockDue"
    :icon="Dumbbell"
    :title="$t('training.noBlockDue')"
    :action-label="$t('training.done.back')"
    @action="backToToday"
  />
</template>

<style scoped>
.done-details-trigger[data-state="open"] svg {
  transform: rotate(180deg);
}

/* Spec §4.2: the only confetti left in the app - a single burst of 10 CSS pieces on a new PR. */
.confetti {
  position: absolute;
  inset: 0 0 auto;
  height: 0;
  pointer-events: none;
}

.confetti__piece {
  position: absolute;
  top: 0;
  left: calc(50% + (var(--i) - 5.5) * 18px);
  width: 6px;
  height: 10px;
  border-radius: 2px;
  background: var(--color-gold-border);
  opacity: 0;
  animation: confetti-fall 1100ms var(--ease-out) forwards;
  animation-delay: calc(var(--i) * 40ms);
}

.confetti__piece:nth-child(3n) {
  background: var(--color-accent);
}

.confetti__piece:nth-child(3n + 1) {
  background: var(--color-success);
}

@keyframes confetti-fall {
  0% {
    opacity: 1;
    transform: translateY(0) rotate(0deg);
  }
  100% {
    opacity: 0;
    transform: translateY(120px) rotate(calc(var(--i) * 70deg));
  }
}

@media (prefers-reduced-motion: reduce) {
  .confetti {
    display: none;
  }
}
</style>
