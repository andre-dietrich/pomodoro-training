<script setup>
import { ref, computed, watch } from "vue";
import RirHint from "../RirHint.vue";
import SafetyBanner from "../SafetyBanner.vue";
import { setQualifiesForProgression, setNeedsLoadReduction } from "../../domain/progression.js";

const props = defineProps({
  setNumber: { type: Number, required: true },
  recommendedLoad: { type: Number, default: null },
  loadLabelKey: { type: String, default: "training.load" },
  targetReps: { type: Array, required: true },
  targetRir: { type: Array, required: true },
});
const emit = defineEmits(["save"]);

// Enum values match what src/domain/progression.js checks: technique === "good"
// and pain === "significant" (see README §56/§64/§98 Test 4/5).
const TECHNIQUE_OPTIONS = ["good", "moderate", "failed"];
const PAIN_OPTIONS = ["none", "moderate", "significant"];

const load = ref(props.recommendedLoad);
// Start at the lower/neutral edge of the range, not the value that alone already
// satisfies the §28 progression check (targetReps[1] / targetRir[0]) — the user
// must actively step up to a "successful" result instead of just confirming it.
const reps = ref(props.targetReps[0]);
const rir = ref(0);
const technique = ref("good");
const pain = ref("none");
const extraConfirmed = ref(false);

const isPainSignificant = computed(() => pain.value === "significant");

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
  if (!canSave.value) return;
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
  <div class="set-logger card">
    <p class="set-logger__label">{{ $t("training.set", { number: setNumber }) }}</p>

    <div class="set-logger__row">
      <label v-if="recommendedLoad != null">
        {{ $t(loadLabelKey) }}
        <input v-model.number="load" name="set_load" type="number" step="0.5" min="0" />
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

    <SafetyBanner v-if="isPainSignificant" variant="critical">
      {{ $t("training.painStop") }}
    </SafetyBanner>

    <button type="button" class="set-logger__confirm" :disabled="!canSave" @click="save">✓</button>
  </div>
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

input {
  padding: var(--space-2);
  border-radius: var(--radius);
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  color: var(--color-text);
  font-size: 1.25rem;
  text-align: center;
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
</style>
