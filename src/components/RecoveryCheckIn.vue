<script setup>
import { computed, reactive, ref } from "vue";

const props = defineProps({
  date: { type: String, required: true },
  initialRecord: { type: Object, default: null },
});
const emit = defineEmits(["save"]);

// §54: recovery data model — two 1–5 wellbeing scales, two 0–10 symptom scales, plus motivation.
// Field names/scales match what src/domain/benchmark.js reads for deload detection
// (general_fatigue_1_to_5, joint_pain_0_to_10).
const FIELDS = [
  { key: "sleep_quality_1_to_5", labelKey: "recovery.sleepQuality", min: 1, max: 5 },
  { key: "general_fatigue_1_to_5", labelKey: "recovery.generalFatigue", min: 1, max: 5 },
  { key: "muscle_soreness_0_to_10", labelKey: "recovery.muscleSoreness", min: 0, max: 10 },
  { key: "joint_pain_0_to_10", labelKey: "recovery.jointPain", min: 0, max: 10 },
  { key: "motivation_1_to_5", labelKey: "recovery.motivation", min: 1, max: 5 },
];

function scaleValues(field) {
  const values = [];
  for (let v = field.min; v <= field.max; v++) values.push(v);
  return values;
}

// Mockup-Brief 2026-08-28, Batch 2 Punkt 1: Pausentag-Grund ist unabhängig von den 5
// Wellness-Pflichtfeldern speicherbar (eigene kleine Aktion, kein eigener canSave-Zweig nötig -
// jeder Wert inkl. Abwahl/null ist gültig). Bewusste Nutzeraktion (Chip-Klick), keine
// Auto-Erkennung - siehe Trainer-Vorschlag Abschnitt 2.
const PAUSED_REASONS = ["pain", "illness", "deload", "travel"];
const pausedReason = ref(props.initialRecord?.paused_reason ?? null);
const pausedReasonSaved = ref(false);

// No pill pre-selected and no default value gets written unless the user actually taps
// it (analogous to the reps/RIR touch-gate in SetLogger.vue, §3 of the design proposal):
// an untouched field would otherwise silently save as "3"/"0", which sits below both
// DELOAD_FATIGUE_THRESHOLD and DELOAD_JOINT_PAIN_THRESHOLD and would mask real exhaustion/pain.
const form = reactive(
  Object.fromEntries(FIELDS.map((f) => [f.key, props.initialRecord?.[f.key] ?? null])),
);
const saved = ref(props.initialRecord != null);
const canSave = computed(() => FIELDS.every((f) => form[f.key] != null));

function selectValue(field, value) {
  form[field.key] = value;
  saved.value = false;
}

function save() {
  if (!canSave.value) return;
  emit("save", { date: props.date, ...form, paused_reason: pausedReason.value });
  saved.value = true;
}

// Eigener, von canSave unabhängiger Speicherpfad: merged in den zuletzt persistierten Datensatz
// (nicht das aktuell offene, evtl. noch unvollständige Formular), damit bereits gespeicherte
// Wellness-Werte nicht durch eine reine Pausentag-Markierung überschrieben/gelöscht werden.
function selectPausedReason(reason) {
  pausedReason.value = pausedReason.value === reason ? null : reason;
  emit("save", { ...props.initialRecord, date: props.date, paused_reason: pausedReason.value });
  pausedReasonSaved.value = true;
}
</script>

<template>
  <details class="recovery-checkin">
    <summary>{{ $t("recovery.summary") }}</summary>

    <div v-for="field in FIELDS" :key="field.key" class="recovery-checkin__field">
      <span class="recovery-checkin__label">{{ $t(field.labelKey) }}</span>
      <div
        class="recovery-checkin__pill-row"
        :class="{ 'recovery-checkin__pill-row--compact': field.max > 5 }"
        role="radiogroup"
        :aria-label="$t(field.labelKey)"
      >
        <button
          v-for="value in scaleValues(field)"
          :key="value"
          type="button"
          class="recovery-checkin__pill"
          :class="{ 'recovery-checkin__pill--active': form[field.key] === value }"
          role="radio"
          :aria-checked="form[field.key] === value"
          @click="selectValue(field, value)"
        >
          {{ value }}
        </button>
      </div>
    </div>

    <button type="button" class="recovery-checkin__save" :disabled="!canSave" @click="save">
      {{ $t("recovery.save") }}
    </button>
    <p v-if="!canSave" class="recovery-checkin__hint">{{ $t("recovery.hint") }}</p>
    <p v-if="saved" class="recovery-checkin__saved">{{ $t("recovery.saved") }}</p>

    <div class="recovery-checkin__field recovery-checkin__field--paused">
      <span class="recovery-checkin__label">{{ $t("recovery.pausedReason") }}</span>
      <div class="recovery-checkin__pill-row" role="radiogroup" :aria-label="$t('recovery.pausedReason')">
        <button
          v-for="reason in PAUSED_REASONS"
          :key="reason"
          type="button"
          class="recovery-checkin__pill recovery-checkin__pill--reason"
          :class="{ 'recovery-checkin__pill--active': pausedReason === reason }"
          role="radio"
          :aria-checked="pausedReason === reason"
          @click="selectPausedReason(reason)"
        >
          {{ $t(`recovery.pausedReasons.${reason}`) }}
        </button>
      </div>
      <p v-if="pausedReasonSaved" class="recovery-checkin__saved">{{ $t("recovery.pausedReasonSaved") }}</p>
    </div>
  </details>
</template>

<style scoped>
.recovery-checkin {
  margin-top: var(--space-4);
  font-size: 0.85rem;
  color: var(--color-text-muted);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  padding: var(--space-2) var(--space-3);
}

summary {
  cursor: pointer;
  color: var(--color-accent);
}

.recovery-checkin__field {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin-top: var(--space-3);
}

.recovery-checkin__label {
  font-size: 0.8rem;
}

.recovery-checkin__pill-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1);
}

.recovery-checkin__pill {
  flex: 1;
  min-width: 32px;
  min-height: 36px;
  padding: var(--space-1);
  border-radius: var(--radius);
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  color: var(--color-text);
  font-size: 0.85rem;
}

.recovery-checkin__pill--active {
  background: var(--color-accent);
  border-color: var(--color-accent);
  color: var(--color-accent-contrast);
}

.recovery-checkin__field--paused {
  border-top: 1px solid var(--color-border);
  padding-top: var(--space-3);
}

.recovery-checkin__pill--reason {
  flex: 0 0 auto;
  min-width: auto;
  padding: var(--space-1) var(--space-2);
}

/* 0–10 scales (11 targets/row) get a smaller, denser pill than the 1–5 rows. */
.recovery-checkin__pill-row--compact .recovery-checkin__pill {
  min-width: 24px;
  min-height: 28px;
  padding: 2px;
  font-size: 0.75rem;
}

.recovery-checkin__save {
  margin-top: var(--space-3);
  padding: var(--space-2) var(--space-3);
  border: none;
  border-radius: var(--radius);
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font-size: 0.9rem;
}

.recovery-checkin__save:disabled {
  opacity: 0.4;
}

.recovery-checkin__hint {
  margin: var(--space-2) 0 0;
  font-size: 0.8rem;
}

.recovery-checkin__saved {
  margin: var(--space-2) 0 0;
  color: var(--color-success);
}
</style>
