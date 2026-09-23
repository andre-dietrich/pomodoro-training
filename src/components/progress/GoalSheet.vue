<script setup>
import { computed, reactive, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { TriangleAlert, OctagonAlert, Info, Lightbulb, ChevronRight } from "@lucide/vue";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  NumberField,
  NumberFieldContent,
  NumberFieldInput,
  NumberFieldDecrement,
  NumberFieldIncrement,
} from "@/components/ui/number-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/components/ui/toast";
import { useAthleteStore } from "../../stores/athlete.js";
import { useGoalsStore } from "../../stores/goals.js";
import { useProfileStore } from "../../stores/profile.js";
import { useProjectionsStore } from "../../stores/projections.js";
import { useTrainingLogStore } from "../../stores/trainingLog.js";
import { EXERCISES } from "../../data/exercises.js";
import {
  GOAL_TYPES,
  checkGoalPlausibility,
  suggestGoals,
  bestRepsForGoalVariation,
  deriveGoalDirection,
} from "../../domain/goals.js";
import { priorsForLevel, levelFromExperience, PRIORS } from "../../domain/forecast.js";
import { toLocalDateString } from "../../domain/date.js";
import { formatDate } from "@/lib/format.js";
import { formatGoalValue, dateFromStr } from "@/lib/goalFormat.js";

// Spec Phase 4 §4.3 "Prognose & Ziele" › GoalSheet + README §106 (Zielmodell, Plausibilität,
// Vorschläge) + §5 (Sicherheitsgrenzen). Neu-Modus: Art (ToggleGroup), Übung (Select), Zielwert
// (NumberField), Horizont-Chips -> target_date, Live-Plausibilität, Vorschläge. Bearbeiten-Modus
// (`goal` gesetzt): nur Zielwert/Datum änderbar, dazu "Archivieren" über AlertDialog. UNSAFE (§5)
// blockiert das Speichern, IMPLAUSIBLE warnt nur.
const props = defineProps({
  open: { type: Boolean, default: false },
  goal: { type: Object, default: null },
});
const emit = defineEmits(["update:open"]);

const { t, locale } = useI18n();
const { toast } = useToast();
const athleteStore = useAthleteStore();
const goalsStore = useGoalsStore();
const profileStore = useProfileStore();
const projections = useProjectionsStore();
const trainingLog = useTrainingLogStore();

const HORIZON_WEEKS = [8, 12, 16, 24];
const STEP = { body_mass: 0.5, exercise_e1rm: 0.5, exercise_reps: 1, relative_strength: 0.05 };
const MIN = { body_mass: 30, exercise_e1rm: 1, exercise_reps: 1, relative_strength: 0.1 };
const FORMAT_OPTIONS = {
  body_mass: { maximumFractionDigits: 1 },
  exercise_e1rm: { maximumFractionDigits: 1 },
  exercise_reps: { maximumFractionDigits: 0 },
  relative_strength: { minimumFractionDigits: 2, maximumFractionDigits: 2 },
};

// §106 "variation_id: nur exercise_reps; Standard: unassistierte Basisvariante".
const BASE_VARIATION = { pull_up: "pronated", push_up: "standard" };

const isEdit = computed(() => props.goal != null);
const athlete = computed(() => athleteStore.profile);

const form = reactive({ type: "body_mass", exerciseId: null, targetValue: null, horizon: "none" });
const archiveOpen = ref(false);
const saving = ref(false);

function roundTo(value, step) {
  return Math.round(value / step) * step;
}

// Rundet auf den Schritt und entfernt Gleitkomma-Reste (0.15000000000000002 -> 0.15).
function roundForType(type, value) {
  if (value == null) return null;
  return Number(roundTo(value, STEP[type]).toFixed(2));
}

function exercisesForType(type) {
  if (type === "body_mass") return [];
  if (type === "exercise_reps") return EXERCISES.filter((e) => e.progression_type === "bodyweight_ladder");
  return EXERCISES.filter((e) => e.progression_type === "load" && e.load_mode?.startsWith("external"));
}

// Trainierte Übungen (mit aktuellem Wert) zuerst, sonst Bibliotheksreihenfolge.
const exerciseOptions = computed(() => {
  const byExercise = athlete.value.strength.byExercise;
  return exercisesForType(form.type)
    .map((e, index) => ({ id: e.id, index, trained: byExercise[e.id] != null }))
    .sort((a, b) => Number(b.trained) - Number(a.trained) || a.index - b.index)
    .map(({ id }) => ({ value: id, label: t(`exercises.${id}.name`) }));
});

function variationFor(type, exerciseId) {
  if (type !== "exercise_reps" || !exerciseId) return null;
  const exercise = EXERCISES.find((e) => e.id === exerciseId);
  if (!exercise) return null;
  const preferred = BASE_VARIATION[exerciseId] ?? "standard";
  return exercise.variations.find((v) => v.id === preferred)?.id ?? exercise.variations[0]?.id ?? null;
}

const variationId = computed(() => (isEdit.value ? props.goal.variation_id : variationFor(form.type, form.exerciseId)));

// Aktueller Wert der Zielkennzahl - dieselben Regeln wie projections.js currentValueForGoal
// (Körpergewicht: 7-Tage-Mittel §70, sonst letzte bekannte Masse bzw. Profilwert - neue Nutzer
// haben nach dem Onboarding keine Messung, Richtung/start_value/§5-Prüfung brauchen trotzdem einen
// Wert; Wdh über `bestRepsForGoalVariation`: Zielvariante oder eine schwerere Sprosse zählt, eine
// leichtere nicht, §63/§106).
function currentValueFor(type, exerciseId, variation) {
  const body = athlete.value.body;
  const entry = exerciseId ? athlete.value.strength.byExercise[exerciseId] : null;
  if (type === "body_mass") return body.mass7dAvgKg ?? body.massKg ?? profileStore.data?.body_mass_kg ?? null;
  if (type === "exercise_e1rm") return entry?.e1rmTotalKg ?? null;
  if (type === "relative_strength") return entry?.relativeStrength ?? null;
  if (type === "exercise_reps") {
    const exercise = EXERCISES.find((e) => e.id === exerciseId);
    if (!exercise || !variation) return null;
    return bestRepsForGoalVariation({ setLogs: trainingLog.setLogs, exercise, variationId: variation, now: new Date() });
  }
  return null;
}

const current = computed(() => currentValueFor(form.type, form.exerciseId, variationId.value));

const level = computed(() => {
  if (form.type === "body_mass") return null;
  return (
    athlete.value.strength.byExercise[form.exerciseId]?.level ??
    athlete.value.strength.overallLevel ??
    levelFromExperience(profileStore.data?.training_experience)
  );
});
const priors = computed(() => (form.type === "body_mass" ? PRIORS.bodyMass : priorsForLevel(level.value)));

function defaultTarget(type, value) {
  if (value == null) return type === "relative_strength" ? 1 : null;
  if (type === "body_mass") {
    const bmi = athlete.value.body.bmi;
    return roundForType(type, bmi != null && bmi > 25 ? value - 3 : value + 2);
  }
  if (type === "exercise_e1rm") return roundForType(type, Math.max(value * 1.1, value + STEP[type]));
  if (type === "exercise_reps") return Math.round(value) + 3;
  return roundForType(type, value + 0.1);
}

function setType(type) {
  if (!type || isEdit.value) return;
  form.type = type;
  form.exerciseId = exerciseOptions.value[0]?.value ?? null;
  form.targetValue = defaultTarget(type, current.value);
}

function setExercise(exerciseId) {
  if (isEdit.value) return;
  form.exerciseId = exerciseId;
  form.targetValue = defaultTarget(form.type, current.value);
}

function addWeeks(weeks) {
  const now = new Date();
  return toLocalDateString(new Date(now.getFullYear(), now.getMonth(), now.getDate() + Math.round(weeks * 7)));
}

const targetDate = computed(() => {
  if (form.horizon === "none") return null;
  if (form.horizon === "keep") return props.goal?.target_date ?? null;
  return addWeeks(Number(form.horizon));
});

const keepDateLabel = computed(() =>
  isEdit.value && props.goal.target_date
    ? t("goals.sheet.horizonKeep", { date: formatDate(dateFromStr(props.goal.target_date), locale.value) })
    : null,
);

watch(
  () => props.open,
  (open) => {
    if (!open) return;
    if (isEdit.value) {
      form.type = props.goal.type;
      form.exerciseId = props.goal.exercise_id;
      form.targetValue = props.goal.target_value;
      form.horizon = props.goal.target_date ? "keep" : "none";
    } else {
      form.horizon = "none";
      setType("body_mass");
    }
  },
);

// ---- Plausibilität (§106/§5) ----------------------------------------------------------------

// §106: Richtung des Ziels. Neu: aus Zielwert vs. aktuellem Wert. Bearbeiten: relativ zum
// gespeicherten start_value (sonst aktueller Wert, sonst bisher gespeicherte Richtung).
const draftDirection = computed(() => {
  const reference = isEdit.value ? (props.goal.start_value ?? current.value) : current.value;
  return (
    deriveGoalDirection({ type: form.type, target_value: form.targetValue, current: reference }) ??
    (isEdit.value ? (props.goal.direction ?? null) : null)
  );
});

const plausibility = computed(() => {
  if (form.targetValue == null) return null;
  if (form.type !== "body_mass" && !form.exerciseId) return null;
  const draft = {
    type: form.type,
    target_value: form.targetValue,
    target_date: targetDate.value,
    exercise_id: form.exerciseId,
    variation_id: variationId.value,
    start_value: current.value ?? props.goal?.start_value ?? null,
    direction: draftDirection.value,
  };
  return checkGoalPlausibility({
    goal: draft,
    current: current.value,
    priors: priors.value,
    level: level.value,
    heightCm: athlete.value.static.heightCm ?? null,
    now: new Date(),
  });
});

const plausibilityAlert = computed(() => {
  const result = plausibility.value;
  if (!result || result.level === "OK") return null;
  if (result.level === "AMBITIOUS") return { variant: "warning", icon: TriangleAlert, text: t("goals.plausibility.AMBITIOUS") };
  if (result.level === "IMPLAUSIBLE") {
    const text = result.earliestPlausibleDate
      ? t("goals.plausibility.IMPLAUSIBLE", { date: formatDate(dateFromStr(result.earliestPlausibleDate), locale.value) })
      : t("goals.plausibility.IMPLAUSIBLE_NEVER");
    return { variant: "critical", icon: OctagonAlert, text };
  }
  if (result.level === "UNSAFE") return { variant: "critical", icon: OctagonAlert, text: t("goals.plausibility.UNSAFE") };
  return { variant: "info", icon: Info, text: t("goals.plausibility.UNKNOWN"), muted: true };
});

const canSave = computed(
  () =>
    !saving.value &&
    form.targetValue != null &&
    (form.type === "body_mass" || form.exerciseId != null) &&
    plausibility.value?.level !== "UNSAFE",
);

const currentText = computed(() =>
  current.value != null
    ? t("goals.sheet.current", { value: formatGoalValue(form.type, current.value, locale.value) })
    : t("goals.sheet.currentUnknown"),
);

const variationText = computed(() =>
  form.type === "exercise_reps" && form.exerciseId && variationId.value
    ? t("goals.sheet.variation", { variation: t(`exercises.${form.exerciseId}.variations.${variationId.value}.name`) })
    : null,
);

// ---- Speichern / Archivieren ------------------------------------------------------------------

async function finish(messageKey) {
  await projections.recompute();
  toast({ title: t(messageKey), variant: "success" });
  emit("update:open", false);
}

async function save() {
  if (!canSave.value) return;
  saving.value = true;
  try {
    if (isEdit.value) {
      await goalsStore.update({
        ...props.goal,
        target_value: form.targetValue,
        target_date: targetDate.value,
        direction: draftDirection.value,
      });
    } else {
      await goalsStore.add(
        {
          type: form.type,
          target_value: form.targetValue,
          target_date: targetDate.value,
          exercise_id: form.type === "body_mass" ? null : form.exerciseId,
          variation_id: variationId.value,
          direction: draftDirection.value,
        },
        { current: current.value, priors: priors.value, heightCm: athlete.value.static.heightCm ?? null, level: level.value },
      );
    }
    await finish("goals.sheet.saved");
  } catch (error) {
    console.error("goal save failed", error);
    toast({ title: t("common.saveError"), variant: "destructive" });
  } finally {
    saving.value = false;
  }
}

async function confirmArchive() {
  if (!isEdit.value || saving.value) return;
  saving.value = true;
  try {
    await goalsStore.archive(props.goal.id);
    await finish("goals.sheet.archived");
  } catch (error) {
    console.error("goal archive failed", error);
    toast({ title: t("common.saveError"), variant: "destructive" });
  } finally {
    saving.value = false;
  }
}

// ---- Vorschläge (§106) ---------------------------------------------------------------------

const suggestions = computed(() => {
  if (isEdit.value) return [];
  return suggestGoals({ athlete: athlete.value, exercises: EXERCISES, existingGoals: goalsStore.items, now: new Date() }).map(
    (s, index) => {
      const value = roundForType(s.type, s.target_value);
      const exercise = s.exercise_id ? t(`exercises.${s.exercise_id}.name`) : "";
      return {
        key: `${s.rationaleKey}-${index}`,
        suggestion: { ...s, target_value: value },
        label: t(s.rationaleKey, { exercise, value: formatGoalValue(s.type, value, locale.value) }),
        until: t("goals.suggest.until", { date: formatDate(dateFromStr(s.suggested_target_date), locale.value) }),
      };
    },
  );
});

function horizonForDate(dateStr) {
  const weeks = (dateFromStr(dateStr).getTime() - Date.now()) / (7 * 24 * 60 * 60 * 1000);
  const chip = HORIZON_WEEKS.find((w) => w >= weeks);
  return chip != null ? String(chip) : "none";
}

function applySuggestion(s) {
  form.type = s.type;
  form.exerciseId = s.exercise_id;
  form.targetValue = s.target_value;
  form.horizon = horizonForDate(s.suggested_target_date);
}
</script>

<template>
  <Sheet :open="open" @update:open="$emit('update:open', $event)">
    <SheetContent side="bottom" class="max-h-[90dvh] overflow-y-auto">
      <SheetHeader class="text-left">
        <SheetTitle>{{ isEdit ? $t("goals.sheet.titleEdit") : $t("goals.sheet.titleNew") }}</SheetTitle>
        <SheetDescription class="sr-only">{{ $t("goals.sheet.description") }}</SheetDescription>
      </SheetHeader>

      <div class="flex flex-col gap-4">
        <div class="flex flex-col gap-2">
          <span class="metric-label">{{ $t("goals.sheet.type") }}</span>
          <ToggleGroup
            type="single"
            variant="chip"
            class="grid grid-cols-2 gap-2"
            :disabled="isEdit"
            :model-value="form.type"
            :aria-label="$t('goals.sheet.type')"
            @update:model-value="setType"
          >
            <ToggleGroupItem v-for="type in GOAL_TYPES" :key="type" :value="type" class="h-auto min-h-11 py-2">
              {{ $t(`goals.sheet.types.${type}`) }}
            </ToggleGroupItem>
          </ToggleGroup>
        </div>

        <div v-if="form.type !== 'body_mass'" class="flex flex-col gap-1">
          <label class="metric-label" for="goal-exercise">{{ $t("goals.sheet.exercise") }}</label>
          <Select :model-value="form.exerciseId" :disabled="isEdit" @update:model-value="setExercise">
            <SelectTrigger id="goal-exercise" class="h-11 w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem v-for="opt in exerciseOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</SelectItem>
            </SelectContent>
          </Select>
          <span v-if="variationText" class="text-xs text-muted-foreground">{{ variationText }}</span>
        </div>

        <div class="flex flex-col gap-1">
          <label class="metric-label" for="goal-target">{{ $t(`goals.sheet.targetUnit.${form.type}`) }}</label>
          <NumberField
            id="goal-target"
            v-model="form.targetValue"
            :min="MIN[form.type]"
            :step="STEP[form.type]"
            :format-options="FORMAT_OPTIONS[form.type]"
            :locale="locale"
          >
            <NumberFieldContent>
              <NumberFieldDecrement />
              <NumberFieldInput />
              <NumberFieldIncrement />
            </NumberFieldContent>
          </NumberField>
          <span class="text-xs text-muted-foreground">{{ currentText }}</span>
        </div>

        <div class="flex flex-col gap-2">
          <span class="metric-label">{{ $t("goals.sheet.horizon") }}</span>
          <ToggleGroup
            type="single"
            variant="chip"
            size="sm"
            class="flex flex-wrap justify-start gap-2"
            :model-value="form.horizon"
            :aria-label="$t('goals.sheet.horizon')"
            @update:model-value="(v) => v && (form.horizon = v)"
          >
            <ToggleGroupItem v-if="keepDateLabel" value="keep">{{ keepDateLabel }}</ToggleGroupItem>
            <ToggleGroupItem value="none">{{ $t("goals.sheet.horizonNone") }}</ToggleGroupItem>
            <ToggleGroupItem v-for="w in HORIZON_WEEKS" :key="w" :value="String(w)">
              {{ $t("goals.sheet.horizonWeeks", { n: w }) }}
            </ToggleGroupItem>
          </ToggleGroup>
        </div>

        <Alert v-if="plausibilityAlert" :variant="plausibilityAlert.variant" :class="plausibilityAlert.muted ? 'text-muted-foreground' : ''">
          <template #icon><component :is="plausibilityAlert.icon" /></template>
          <AlertDescription>{{ plausibilityAlert.text }}</AlertDescription>
        </Alert>

        <div class="flex flex-col gap-2">
          <Button type="button" size="lg" class="w-full" :disabled="!canSave" @click="save">
            {{ $t("goals.sheet.save") }}
          </Button>
          <Button v-if="isEdit" type="button" variant="outline" class="w-full" @click="archiveOpen = true">
            {{ $t("goals.sheet.archive") }}
          </Button>
        </div>

        <template v-if="suggestions.length > 0">
          <Separator />
          <div class="flex flex-col gap-1">
            <h3 class="flex items-center gap-1 text-sm font-semibold text-muted-foreground">
              <Lightbulb class="h-4 w-4 text-primary" aria-hidden="true" />
              {{ $t("goals.suggest.title") }}
            </h3>
            <button
              v-for="s in suggestions"
              :key="s.key"
              type="button"
              class="flex min-h-11 w-full items-center gap-2 rounded-lg py-2 text-left hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              @click="applySuggestion(s.suggestion)"
            >
              <div class="flex min-w-0 flex-1 flex-col">
                <span class="text-sm font-medium">{{ s.label }}</span>
                <span class="text-xs text-muted-foreground">{{ s.until }}</span>
              </div>
              <ChevronRight class="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </button>
          </div>
        </template>
      </div>
    </SheetContent>
  </Sheet>

  <AlertDialog v-model:open="archiveOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{{ $t("goals.sheet.archiveTitle") }}</AlertDialogTitle>
        <AlertDialogDescription>{{ $t("goals.sheet.archiveBody") }}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{{ $t("goals.sheet.cancel") }}</AlertDialogCancel>
        <AlertDialogAction :disabled="saving" @click="confirmArchive">{{ $t("goals.sheet.archive") }}</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
