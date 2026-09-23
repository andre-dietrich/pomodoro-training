<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  STRENGTH_LEVELS,
  nextLevelThreshold,
  nextBodyweightRepsThreshold,
} from "../../domain/athlete/strengthLevel.js";
import { formatDecimal } from "@/lib/format.js";

// Spec Phase 4 §4.3 "Du" (Kraftniveau-Karte): eine Zeile je Bewegungsmuster mit Level-Badge,
// Kennzahl (relative Kraft ODER Wiederholungen bei reinen Körpergewichtsmustern wie vertical_pull,
// README §103), 4-Segment-Balken (die EINE `ui/progress`-Implementierung, §3.4 - keine eigenen
// Segment-Divs) und einem Popover mit der nächsten Stufe + dem Pflicht-Hinweis "grobe Einordnung"
// (README §103: die Tabellen sind Annahmen, keine gemessene Kraftstandard-Studie).
const props = defineProps({
  pattern: { type: String, required: true },
  entry: { type: Object, required: true }, // athlete.strength.byPattern[pattern]
  exerciseState: { type: Object, default: null }, // athlete.strength.byExercise[entry.sourceExerciseId]
  sex: { type: String, default: "unspecified" },
  age: { type: Number, default: null },
});

const { t, locale } = useI18n();

// §41/§103: Muster ohne e1RM-Basis (aktuell nur vertical_pull über pull_up) werden über
// Wiederholungen statt relativer Kraft eingeordnet - byPattern trägt dafür e1rmTotalKg: null.
const isBodyweight = computed(() => props.entry.e1rmTotalKg == null);

const valueText = computed(() => {
  if (!isBodyweight.value && props.entry.relativeStrength != null) {
    return t("athlete.strength.relativeValue", {
      value: formatDecimal(props.entry.relativeStrength, locale.value, { decimals: 2 }),
    });
  }
  if (isBodyweight.value && props.exerciseState?.maxReps28d != null) {
    return t("athlete.strength.repsValue", { value: props.exerciseState.maxReps28d });
  }
  return "—";
});

const levelIndex = computed(() => STRENGTH_LEVELS.indexOf(props.entry.level));
// untrained -> 25, novice -> 50, intermediate -> 75, advanced -> 100; kein Level -> leerer Balken.
const barValue = computed(() => (levelIndex.value === -1 ? 0 : (levelIndex.value + 1) * 25));

const nextThreshold = computed(() => {
  if (props.entry.level == null) return null;
  if (isBodyweight.value) {
    return nextBodyweightRepsThreshold({
      exerciseId: props.entry.sourceExerciseId,
      level: props.entry.level,
      sex: props.sex,
      age: props.age,
    });
  }
  return nextLevelThreshold({ pattern: props.pattern, level: props.entry.level, sex: props.sex, age: props.age });
});

const nextThresholdText = computed(() => {
  const next = nextThreshold.value;
  if (!next) return null;
  const levelLabel = t(`athlete.level.${next.level}`);
  if (isBodyweight.value) {
    return t("athlete.strength.nextLevelReps", { level: levelLabel, value: next.reps });
  }
  return t("athlete.strength.nextLevelRelative", {
    level: levelLabel,
    value: formatDecimal(next.relativeStrength, locale.value, { decimals: 2 }),
  });
});
</script>

<template>
  <Popover>
    <PopoverTrigger as-child>
      <button
        type="button"
        class="flex min-h-11 w-full flex-col gap-1.5 rounded-md py-2 text-left hover:bg-muted"
      >
        <div class="flex items-center justify-between gap-2">
          <span class="min-w-0 flex-1 text-base">{{ $t(`patterns.${pattern}`) }}</span>
          <Badge v-if="entry.level" variant="secondary" class="shrink-0">{{ $t(`athlete.level.${entry.level}`) }}</Badge>
        </div>
        <div class="flex items-center gap-2">
          <Progress :model-value="barValue" class="h-1.5 flex-1" />
          <span class="metric-value shrink-0 text-sm text-muted-foreground">{{ valueText }}</span>
        </div>
      </button>
    </PopoverTrigger>
    <PopoverContent class="w-72 text-sm">
      <p v-if="nextThresholdText">{{ nextThresholdText }}</p>
      <p v-else-if="entry.level === 'advanced'">{{ $t("athlete.strength.atTop") }}</p>
      <p class="mt-2 text-xs text-muted-foreground">{{ $t("athlete.level.caveat") }}</p>
    </PopoverContent>
  </Popover>
</template>
