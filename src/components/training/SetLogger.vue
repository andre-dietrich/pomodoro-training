<script setup>
import { ref, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import RirHint from "../RirHint.vue";
import SafetyBanner from "../SafetyBanner.vue";
import LineChart from "../charts/LineChart.vue";
import { setQualifiesForProgression, setNeedsLoadReduction } from "../../domain/progression.js";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const props = defineProps({
  setNumber: { type: Number, required: true },
  recommendedLoad: { type: Number, default: null },
  loadLabelKey: { type: String, default: "training.load" },
  targetReps: { type: Array, required: true },
  targetRir: { type: Array, required: true },
  // Last time this exercise was logged (TrainingView's existing `lastLog`) - purely cosmetic
  // display (the "Letztes Mal"-line + delta chip), never a source of safety decisions.
  previousSet: { type: Object, default: null }, // { load, reps, rir } | null
  // Recent e1RM points (TrainingView's getE1RMTrendPoints), for the inline sparkline.
  trendPoints: { type: Array, default: () => [] },
  // Task 3 fix round 1: true while TrainingView's onSetSaved is persisting this set (awaiting
  // trainingLog.startSession/logSet) - disables the confirm button so a double-tap can't fire a
  // second save while the first is still in flight (which would race set_index/duplicate sessions).
  saving: { type: Boolean, default: false },
});
const emit = defineEmits(["save"]);
const { t } = useI18n();

// Enum values match what src/domain/progression.js checks: technique === "good" and
// pain === "none"/"mild" (valid for progression, §65) vs pain === "severe" (§56: abbrechen).
const TECHNIQUE_OPTIONS = ["good", "moderate", "failed"];
const PAIN_OPTIONS = ["none", "mild", "moderate", "severe"];

const load = ref(props.recommendedLoad);
// Start at the lower/neutral edge of the range, not the value that alone already
// satisfies the §28 progression check (targetReps[1] / targetRir[0]) — the user
// must actively step up to a "successful" result instead of just confirming it.
const reps = ref(props.targetReps[0]);
const rir = ref(0);
const technique = ref("good");
const pain = ref("none");
const extraConfirmed = ref(false);

const isPainSevere = computed(() => pain.value === "severe");
// §56: Pain 3-4 ("anpassen") is worth flagging but must not block saving like severe pain does.
const isPainModerate = computed(() => pain.value === "moderate");

const lastSetText = computed(() => {
  if (!props.previousSet) return null;
  const { load: prevLoad, reps: prevReps, rir: prevRir } = props.previousSet;
  return prevLoad != null
    ? t("training.lastSet", { load: prevLoad, reps: prevReps, rir: prevRir })
    : t("training.lastSetNoLoad", { reps: prevReps, rir: prevRir });
});

// Rein kosmetischer Vergleich zum letzten Mal - löst nie selbst eine Warnung aus (das bleibt
// exklusiv Aufgabe von wouldTriggerReduction/SafetyBanner unten).
const loadDelta = computed(() => {
  if (props.previousSet?.load == null || load.value == null) return null;
  return load.value - props.previousSet.load;
});

const loadDeltaText = computed(() => {
  if (loadDelta.value == null) return null;
  return loadDelta.value === 0
    ? t("training.loadDeltaSame")
    : t("training.loadDeltaChange", { sign: loadDelta.value > 0 ? "+" : "", value: loadDelta.value.toFixed(1) });
});

// §27/§28: wo im Double-Progression-Wiederholungsbereich der aktuelle Satz steht.
const repsProgressText = computed(() => {
  const target = props.targetReps[1];
  const remaining = target - reps.value;
  return remaining > 0
    ? t("training.repsProgress", { reps: reps.value, target, remaining, rir: rir.value })
    : t("training.repsProgressReady", { reps: reps.value, target, rir: rir.value });
});

// Same §28/§30 rules TrainingView builds for evaluateExercise(), applied to the single
// set currently on the stepper — lets us warn before an unreflected value accidentally
// triggers progression/load-reduction, in either direction.
const rules = computed(() => ({
  lowerReps: props.targetReps[0],
  upperReps: props.targetReps[1],
  targetRir: props.targetRir[0],
}));
const currentSet = computed(() => ({
  reps: reps.value,
  rir: rir.value,
  technique: technique.value,
  pain: pain.value,
}));
const wouldTriggerProgress = computed(() => setQualifiesForProgression(currentSet.value, rules.value));
const wouldTriggerReduction = computed(() => setNeedsLoadReduction(currentSet.value, rules.value));
const needsExtraConfirm = computed(() => wouldTriggerProgress.value || wouldTriggerReduction.value);

// Any value change invalidates a previous extra-confirmation — re-confirm required.
watch([reps, rir, technique, pain], () => {
  extraConfirmed.value = false;
});

// The neutral starting values above never satisfy the progression/reduction
// predicates on their own (verified: reps === lowerReps fails both "< lowerReps"
// and ">= upperReps"; rir === 0 fails ">= targetRir"), so an unreflected confirm
// tap can't silently trigger either outcome — needsExtraConfirm below is what
// actually guards that, for any value the stepper reaches, touched or not.
const canSave = computed(() => !needsExtraConfirm.value || extraConfirmed.value);

function step(field, delta, min, max) {
  const current = field === "reps" ? reps.value : rir.value;
  const next = Math.min(max, Math.max(min, current + delta));
  if (field === "reps") {
    reps.value = next;
  } else {
    rir.value = next;
  }
}

function save() {
  if (!canSave.value || props.saving) return;
  emit("save", {
    load: load.value,
    reps: reps.value,
    rir: rir.value,
    technique: technique.value,
    pain: pain.value,
  });
}
</script>

<template>
  <Card class="set-logger">
    <p class="set-logger__label">{{ $t("training.set", { number: setNumber }) }}</p>

    <div v-if="lastSetText" class="set-logger__comparison">
      <p class="set-logger__last">{{ lastSetText }}</p>
      <div class="set-logger__delta-group">
        <LineChart
          v-if="trendPoints.length > 1"
          compact
          highlight-last
          :points="trendPoints"
          class="set-logger__sparkline"
        />
        <span
          v-if="loadDeltaText"
          class="set-logger__delta-chip"
          :class="{ 'set-logger__delta-chip--up': loadDelta > 0 }"
        >
          {{ loadDeltaText }}
        </span>
      </div>
    </div>

    <div class="set-logger__row">
      <label v-if="recommendedLoad != null">
        {{ $t(loadLabelKey) }}
        <Input v-model.number="load" name="set_load" type="number" step="0.5" min="0" />
      </label>
      <div class="set-logger__stepper-field">
        <span class="set-logger__stepper-label">{{ $t("training.reps") }}</span>
        <div class="set-logger__stepper">
          <button
            type="button"
            class="set-logger__step-btn"
            :disabled="reps <= 0"
            :aria-label="$t('training.decrement')"
            @click="step('reps', -1, 0, 100)"
          >
            −
          </button>
          <output class="set-logger__stepper-value" name="set_reps">{{ reps }}</output>
          <button
            type="button"
            class="set-logger__step-btn"
            :aria-label="$t('training.increment')"
            @click="step('reps', 1, 0, 100)"
          >
            +
          </button>
        </div>
      </div>
      <div class="set-logger__stepper-field">
        <span class="set-logger__stepper-label">{{ $t("training.rir") }}</span>
        <div class="set-logger__stepper">
          <button
            type="button"
            class="set-logger__step-btn"
            :disabled="rir <= 0"
            :aria-label="$t('training.decrement')"
            @click="step('rir', -1, 0, 10)"
          >
            −
          </button>
          <output class="set-logger__stepper-value" name="set_rir">{{ rir }}</output>
          <button
            type="button"
            class="set-logger__step-btn"
            :aria-label="$t('training.increment')"
            @click="step('rir', 1, 0, 10)"
          >
            +
          </button>
        </div>
      </div>
    </div>

    <p class="set-logger__reps-progress">{{ repsProgressText }}</p>

    <RirHint :value="rir" />

    <div class="set-logger__pills">
      <span class="set-logger__pills-label">{{ $t("training.technique") }}</span>
      <div class="set-logger__pill-row" role="radiogroup" :aria-label="$t('training.technique')">
        <button
          v-for="opt in TECHNIQUE_OPTIONS"
          :key="opt"
          type="button"
          class="set-logger__pill"
          :class="{ 'set-logger__pill--active': technique === opt }"
          role="radio"
          :aria-checked="technique === opt"
          @click="technique = opt"
        >
          {{ $t(`training.techniqueOptions.${opt}`) }}
        </button>
      </div>
    </div>

    <div class="set-logger__pills">
      <span class="set-logger__pills-label">{{ $t("training.pain") }}</span>
      <div class="set-logger__pill-row" role="radiogroup" :aria-label="$t('training.pain')">
        <button
          v-for="opt in PAIN_OPTIONS"
          :key="opt"
          type="button"
          class="set-logger__pill"
          :class="{ 'set-logger__pill--active': pain === opt }"
          role="radio"
          :aria-checked="pain === opt"
          @click="pain = opt"
        >
          {{ $t(`training.painOptions.${opt}`) }}
        </button>
      </div>
    </div>

    <SafetyBanner v-if="needsExtraConfirm" variant="warning">
      {{ $t(wouldTriggerReduction ? "training.confirmReduction" : "training.confirmProgress") }}
      <label class="set-logger__confirm-check">
        <input type="checkbox" v-model="extraConfirmed" name="set_confirm_values" />
        {{ $t("training.confirmValuesCorrect") }}
      </label>
    </SafetyBanner>

    <SafetyBanner v-if="isPainModerate" variant="caution">
      {{ $t("training.painAdjust") }}
    </SafetyBanner>

    <SafetyBanner v-if="isPainSevere" variant="critical">
      {{ $t("training.painStop") }}
    </SafetyBanner>

    <button type="button" class="set-logger__confirm" :disabled="!canSave || saving" @click="save">✓</button>
  </Card>
</template>

<style scoped>
.set-logger {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-4);
}

.set-logger__label {
  font-weight: 600;
}

.set-logger__comparison {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.set-logger__last {
  margin: 0;
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

.set-logger__delta-group {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-shrink: 0;
}

.set-logger__delta-chip {
  display: inline-flex;
  align-items: center;
  padding: 3px var(--space-2);
  border-radius: var(--radius-pill);
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  color: var(--color-text-muted);
  background: var(--color-surface);
}

/* Purely cosmetic - never the channel for safety-relevant info, that stays on SafetyBanner above. */
.set-logger__delta-chip--up {
  color: var(--color-accent);
  background: var(--color-accent-secondary);
}

.set-logger__reps-progress {
  margin: 0;
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

.set-logger__row {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.set-logger__confirm-check {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: 0.85rem;
}

label {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  font-size: 0.8rem;
  color: var(--color-text-muted);
  flex: 1;
}

.set-logger__stepper-field {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  font-size: 0.8rem;
  color: var(--color-text-muted);
  flex: 1;
}

.set-logger__stepper {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.set-logger__step-btn {
  min-width: 44px;
  min-height: 44px;
  border-radius: var(--radius);
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  color: var(--color-text);
  font-size: 1.25rem;
  line-height: 1;
}

.set-logger__step-btn:disabled {
  opacity: 0.4;
}

.set-logger__stepper-value {
  flex: 1;
  text-align: center;
  font-size: 1.25rem;
  color: var(--color-text);
}

.set-logger__pills {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.set-logger__pills-label {
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

.set-logger__pill-row {
  display: flex;
  gap: var(--space-2);
}

.set-logger__pill {
  flex: 1;
  min-height: 44px;
  padding: var(--space-2);
  border-radius: var(--radius);
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  color: var(--color-text);
  font-size: 0.85rem;
}

.set-logger__pill--active {
  background: var(--color-accent);
  border-color: var(--color-accent);
  color: var(--color-accent-contrast);
}

.set-logger__confirm {
  padding: var(--space-3);
  border: none;
  border-radius: var(--radius);
  background: var(--color-success);
  color: var(--color-accent-contrast);
  font-size: 1.5rem;
}

.set-logger__confirm:disabled {
  opacity: 0.4;
}

/* apple-design: respond on pointer-down, not release - instant press feedback, no spring needed
   for a one-shot tap (the component unmounts right after, so nothing to animate post-click). */
.set-logger__confirm:active:not(:disabled) {
  transform: scale(0.97);
  transition: transform 100ms ease-out;
}

@media (prefers-reduced-motion: reduce) {
  .set-logger__confirm:active:not(:disabled) {
    transform: none;
  }
}
</style>
