<script setup>
import { ref, computed, watch, onUnmounted } from "vue";
import { useI18n } from "vue-i18n";
import LineChart from "../charts/LineChart.vue";
import SetInputFields from "../SetInputFields.vue";
import { setQualifiesForProgression, setNeedsLoadReduction } from "../../domain/progression.js";
import { formatKg } from "@/lib/format.js";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { badgeVariants } from "@/components/ui/badge";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { TriangleAlert, OctagonAlert, Check, ChevronDown } from "@lucide/vue";
import { cn } from "@/lib/utils";

// Spec §4.2 "5-Sekunden-Logger": Kopfzeile (Satz i von n + Ziel), Last/Wdh/RIR-Trio (SetInputFields),
// Technik/Schmerz als Popover-Chips, ein großer Speichern-Button, "Letztes Mal" + Sparkline unten.
const props = defineProps({
  setNumber: { type: Number, required: true },
  totalSets: { type: Number, required: true },
  recommendedLoad: { type: Number, default: null },
  // false for pure bodyweight exercises (no load field at all).
  showLoad: { type: Boolean, default: true },
  loadLabelKey: { type: String, default: "training.load" },
  // equipmentStore.data?.dumbbells - NumberField step (increment_kg) / min (minimum_kg_each).
  equipment: { type: Object, default: null },
  // Anzeige-Vorgabe (evtl. rampen-/tagesform-angepasst, prescribeSession().display).
  targetReps: { type: Array, required: true },
  targetRir: { type: Array, required: true },
  // README §105 Punkt 4: die Basis-Bewertungsregeln ({ lowerReps, upperReps, targetRir } aus
  // prescribeSession().evaluationRules) - NUR diese entscheiden über die "wird Progression/
  // Lastreduktion auslösen"-Warnung und die Zwei-Schritt-Bestätigung, genau wie finish() die Einheit
  // bewertet. Die angepasste Anzeige (targetReps/targetRir) darf das nie, sonst würde z. B. bei
  // Tagesform LOW (RIR 3-4 angezeigt) ein normaler RIR-2-Satz fälschlich als Lastreduktion gewarnt.
  // Ohne Prop (Altaufrufer) fällt es auf die Anzeige zurück.
  evaluationRules: { type: Object, default: null },
  // Last time this exercise was logged - purely cosmetic "Letztes Mal"-line, never a source of
  // safety decisions.
  previousSet: { type: Object, default: null }, // { load, reps, rir } | null
  // Recent total-load e1RM points (TrainingView: getE1RMTotalTrendPoints, §37/§41), for the inline sparkline.
  trendPoints: { type: Array, default: () => [] },
  // Task 3: true while TrainingView's onSetSaved is persisting this set - disables the save button so
  // a double-tap can't fire a second save while the first is still in flight.
  saving: { type: Boolean, default: false },
});
const emit = defineEmits(["save"]);
const { t, locale } = useI18n();

// Enum values match what src/domain/progression.js checks: technique === "good" and
// pain === "none"/"mild" (valid for progression, §65) vs pain === "severe" (§56: abbrechen).
const TECHNIQUE_OPTIONS = ["good", "moderate", "failed"];
const PAIN_OPTIONS = ["none", "mild", "moderate", "severe"];
const CHECK_POP_MS = 240;

const load = ref(props.recommendedLoad);
// Reps start at the lower edge of the range (never the value that alone satisfies §28), RIR has NO
// default at all (design-proposal #3): saving stays disabled until the user actively picked one.
const reps = ref(props.targetReps[0]);
const rir = ref(null);
const technique = ref("good");
const pain = ref("none");
const extraConfirmed = ref(false);
const techniqueOpen = ref(false);
const painOpen = ref(false);
const popping = ref(false);
let popTimeout = null;

const isPainSevere = computed(() => pain.value === "severe");
// §56: Pain 3-4 ("anpassen") is worth flagging but must not block saving like severe pain does.
const isPainModerate = computed(() => pain.value === "moderate");

const rirTargetText = computed(() => {
  const [min, max] = props.targetRir;
  return max == null || min === max ? `${min}` : `${min}–${max}`;
});

const lastSetText = computed(() => {
  if (!props.previousSet) return null;
  const { load: prevLoad, reps: prevReps, rir: prevRir } = props.previousSet;
  return prevLoad != null
    ? t("training.lastSet", { load: formatKg(prevLoad, locale.value), reps: prevReps, rir: prevRir })
    : t("training.lastSetNoLoad", { reps: prevReps, rir: prevRir });
});

// §27/§28: where this set sits in the double-progression range - only shown close to the top
// (remaining <= 2), where it actually changes what the user does next.
const repsRemaining = computed(() => props.targetReps[1] - reps.value);
const repsProgressText = computed(() => {
  if (repsRemaining.value > 2) return null;
  return repsRemaining.value > 0
    ? t("training.repsProgress", { remaining: repsRemaining.value })
    : t("training.repsProgressReady");
});

// Same §28/§30 rules TrainingView uses for evaluateExercise() in finish(), applied to the single set
// currently entered - warns before an unreflected value accidentally triggers progression/load-
// reduction. §105 Punkt 4: evaluationRules (Basis), nie die angepasste Anzeige-Vorgabe.
const rules = computed(
  () =>
    props.evaluationRules ?? {
      lowerReps: props.targetReps[0],
      upperReps: props.targetReps[1],
      targetRir: props.targetRir[0],
    },
);
const currentSet = computed(() => ({
  reps: reps.value,
  rir: rir.value,
  technique: technique.value,
  pain: pain.value,
}));
const hasRir = computed(() => rir.value != null);
const wouldTriggerProgress = computed(() => hasRir.value && setQualifiesForProgression(currentSet.value, rules.value));
const wouldTriggerReduction = computed(() => hasRir.value && setNeedsLoadReduction(currentSet.value, rules.value));
const needsExtraConfirm = computed(() => wouldTriggerProgress.value || wouldTriggerReduction.value);

// Any value change invalidates a previous extra-confirmation - re-confirm required.
watch([reps, rir, technique, pain], () => {
  extraConfirmed.value = false;
});

const canSave = computed(() => hasRir.value && (!needsExtraConfirm.value || extraConfirmed.value));
// Two-step primary button (replaces the old checkbox): first tap confirms, second tap saves.
const awaitingConfirm = computed(() => hasRir.value && needsExtraConfirm.value && !extraConfirmed.value);

function selectTechnique(value) {
  if (value) technique.value = value;
  techniqueOpen.value = false;
}

function selectPain(value) {
  if (value) pain.value = value;
  painOpen.value = false;
}

function onPrimary() {
  if (!hasRir.value || props.saving) return;
  if (awaitingConfirm.value) {
    extraConfirmed.value = true;
    return;
  }
  if (!canSave.value) return;
  popping.value = true;
  clearTimeout(popTimeout);
  popTimeout = setTimeout(() => {
    popping.value = false;
  }, CHECK_POP_MS);
  emit("save", {
    load: props.showLoad ? load.value : null,
    reps: reps.value,
    rir: rir.value,
    technique: technique.value,
    pain: pain.value,
  });
}

onUnmounted(() => clearTimeout(popTimeout));

const chipClass = cn(badgeVariants({ variant: "outline" }), "min-h-11 gap-1 px-3 text-sm font-medium");
</script>

<template>
  <Card>
    <CardContent class="flex flex-col gap-5 p-5">
      <div class="flex items-baseline justify-between gap-3">
        <p class="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {{ $t("training.setOf", { number: setNumber, total: totalSets }) }}
        </p>
        <p class="metric-value text-sm">
          {{ $t("training.setTarget", { min: targetReps[0], max: targetReps[1], rir: rirTargetText }) }}
        </p>
      </div>

      <SetInputFields
        v-model:load="load"
        v-model:reps="reps"
        v-model:rir="rir"
        :equipment="equipment"
        :show-load="showLoad"
        :load-label-key="loadLabelKey"
        :target-rir="targetRir[0]"
        :target-reps="targetReps"
      />

      <p v-if="repsProgressText" class="text-sm text-muted-foreground">{{ repsProgressText }}</p>

      <div class="flex flex-wrap gap-2">
        <Popover v-model:open="techniqueOpen">
          <PopoverTrigger as-child>
            <button type="button" :class="chipClass">
              {{ $t("training.chip", { label: $t("training.technique"), value: $t(`training.techniqueOptions.${technique}`) }) }}
              <ChevronDown class="h-4 w-4" aria-hidden="true" />
            </button>
          </PopoverTrigger>
          <PopoverContent class="w-64" align="start">
            <RadioGroup :model-value="technique" :aria-label="$t('training.technique')" @update:model-value="selectTechnique">
              <label
                v-for="opt in TECHNIQUE_OPTIONS"
                :key="opt"
                class="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 hover:bg-muted"
              >
                <RadioGroupItem :id="`technique-${opt}`" :value="opt" />
                <span class="text-sm">{{ $t(`training.techniqueOptions.${opt}`) }}</span>
              </label>
            </RadioGroup>
          </PopoverContent>
        </Popover>

        <Popover v-model:open="painOpen">
          <PopoverTrigger as-child>
            <button
              type="button"
              :class="cn(chipClass, isPainModerate && 'border-[var(--color-warning-border)]', isPainSevere && 'border-[var(--color-danger-border)]')"
            >
              {{ $t("training.chip", { label: $t("training.pain"), value: $t(`training.painOptions.${pain}`) }) }}
              <ChevronDown class="h-4 w-4" aria-hidden="true" />
            </button>
          </PopoverTrigger>
          <PopoverContent class="w-64" align="start">
            <RadioGroup :model-value="pain" :aria-label="$t('training.pain')" @update:model-value="selectPain">
              <label
                v-for="opt in PAIN_OPTIONS"
                :key="opt"
                class="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 hover:bg-muted"
              >
                <RadioGroupItem :id="`pain-${opt}`" :value="opt" />
                <span class="flex flex-col">
                  <span class="text-sm">{{ $t(`training.painOptions.${opt}`) }}</span>
                  <span class="text-xs text-muted-foreground">{{ $t(`training.painHints.${opt}`) }}</span>
                </span>
              </label>
            </RadioGroup>
          </PopoverContent>
        </Popover>
      </div>

      <Alert v-if="isPainModerate" variant="caution">
        <template #icon><TriangleAlert /></template>
        <AlertDescription>{{ $t("training.painAdjust") }}</AlertDescription>
      </Alert>

      <Alert v-if="isPainSevere" variant="critical">
        <template #icon><OctagonAlert /></template>
        <AlertDescription>{{ $t("training.painStop") }}</AlertDescription>
      </Alert>

      <Alert v-if="needsExtraConfirm" variant="warning">
        <template #icon><TriangleAlert /></template>
        <AlertDescription>
          {{ $t(wouldTriggerReduction ? "training.confirmReduction" : "training.confirmProgress") }}
        </AlertDescription>
      </Alert>

      <Button
        type="button"
        size="lg"
        class="w-full"
        :class="{ 'check-pop': popping }"
        :variant="awaitingConfirm ? 'outline' : 'default'"
        :disabled="!hasRir || saving"
        @click="onPrimary"
      >
        <Check class="h-5 w-5" aria-hidden="true" />
        {{ awaitingConfirm ? $t("training.confirmAndSave") : $t("training.saveSet") }}
      </Button>
      <p v-if="!hasRir" class="-mt-3 text-center text-xs text-muted-foreground">{{ $t("training.rirRequired") }}</p>

      <div v-if="lastSetText" class="flex items-center justify-between gap-3">
        <p class="text-sm tabular-nums text-muted-foreground">{{ lastSetText }}</p>
        <LineChart v-if="trendPoints.length > 1" compact highlight-last :points="trendPoints" class="shrink-0" />
      </div>
    </CardContent>
  </Card>
</template>
