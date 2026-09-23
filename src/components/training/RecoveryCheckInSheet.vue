<script setup>
import { computed, reactive, ref, watch } from "vue";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Spec §3.1 ("RecoveryCheckIn → Sheet mit Slidern"): ersetzt components/RecoveryCheckIn.vue.
// §54 Datenmodell unverändert - zwei 1–5-Wohlbefindensskalen, zwei 0–10-Symptomskalen, Motivation;
// Feldnamen wie von domain/benchmark.js (Deload-Erkennung) gelesen.
const props = defineProps({
  open: { type: Boolean, default: false },
  date: { type: String, required: true },
  initialRecord: { type: Object, default: null },
});
const emit = defineEmits(["update:open", "save"]);

const FIELDS = [
  { key: "sleep_quality_1_to_5", labelKey: "recovery.sleepQuality", min: 1, max: 5 },
  { key: "general_fatigue_1_to_5", labelKey: "recovery.generalFatigue", min: 1, max: 5 },
  { key: "muscle_soreness_0_to_10", labelKey: "recovery.muscleSoreness", min: 0, max: 10 },
  { key: "joint_pain_0_to_10", labelKey: "recovery.jointPain", min: 0, max: 10 },
  { key: "motivation_1_to_5", labelKey: "recovery.motivation", min: 1, max: 5 },
];

const PAUSED_REASONS = ["pain", "illness", "deload", "travel"];

// Unverändert aus RecoveryCheckIn.vue übernommen: ein Feld zählt erst als gesetzt, wenn es wirklich
// berührt wurde - ein stiller Default ("3"/"0") läge unter DELOAD_FATIGUE_THRESHOLD/
// DELOAD_JOINT_PAIN_THRESHOLD und würde echte Erschöpfung/Schmerz maskieren. Der Slider-Daumen steht
// bis dahin nur optisch in der Skalenmitte, der Wert wird als "–" angezeigt.
const form = reactive({});
const pausedReason = ref(null);

function reset() {
  for (const field of FIELDS) form[field.key] = props.initialRecord?.[field.key] ?? null;
  pausedReason.value = props.initialRecord?.paused_reason ?? null;
}
reset();
watch(
  () => props.open,
  (open) => {
    if (open) reset();
  },
);

const canSave = computed(() => FIELDS.every((f) => form[f.key] != null));

function sliderValue(field) {
  return [form[field.key] ?? Math.round((field.min + field.max) / 2)];
}

function setValue(field, value) {
  if (Array.isArray(value) && value.length > 0) form[field.key] = value[0];
}

function save() {
  if (!canSave.value) return;
  emit("save", { date: props.date, ...form, paused_reason: pausedReason.value });
  emit("update:open", false);
}

// Eigener, von canSave unabhängiger Speicherpfad (wie in RecoveryCheckIn.vue): merged in den zuletzt
// persistierten Datensatz, damit gespeicherte Wellness-Werte nicht durch eine reine
// Pausentag-Markierung überschrieben werden.
function selectPausedReason(reason) {
  pausedReason.value = reason || null;
  emit("save", { ...props.initialRecord, date: props.date, paused_reason: pausedReason.value });
}
</script>

<template>
  <Sheet :open="open" @update:open="$emit('update:open', $event)">
    <SheetContent side="bottom">
      <SheetHeader class="text-left">
        <SheetTitle>{{ $t("today.checkIn.title") }}</SheetTitle>
        <SheetDescription>{{ $t("today.checkIn.description") }}</SheetDescription>
      </SheetHeader>

      <div class="flex flex-col gap-4">
        <div v-for="field in FIELDS" :key="field.key" class="flex flex-col gap-1">
          <div class="flex items-baseline justify-between gap-2">
            <span :id="`checkin-${field.key}`" class="text-sm font-medium">{{ $t(field.labelKey) }}</span>
            <span
              :class="cn('metric-value text-sm', form[field.key] == null ? 'text-muted-foreground' : 'font-semibold')"
            >
              {{ form[field.key] ?? "–" }} / {{ field.max }}
            </span>
          </div>
          <Slider
            :model-value="sliderValue(field)"
            :min="field.min"
            :max="field.max"
            :step="1"
            :aria-labelledby="`checkin-${field.key}`"
            :class="form[field.key] == null ? 'opacity-60' : ''"
            @update:model-value="setValue(field, $event)"
            @value-commit="setValue(field, $event)"
          />
        </div>
      </div>

      <div class="flex flex-col gap-2">
        <Button type="button" size="lg" class="w-full" :disabled="!canSave" @click="save">{{ $t("recovery.save") }}</Button>
        <p v-if="!canSave" class="text-xs text-muted-foreground">{{ $t("recovery.hint") }}</p>
      </div>

      <div class="flex flex-col gap-2 border-t pt-4">
        <span class="text-sm font-medium">{{ $t("recovery.pausedReason") }}</span>
        <ToggleGroup
          type="single"
          variant="chip"
          class="flex-wrap justify-start"
          :model-value="pausedReason"
          :aria-label="$t('recovery.pausedReason')"
          @update:model-value="selectPausedReason"
        >
          <ToggleGroupItem v-for="reason in PAUSED_REASONS" :key="reason" :value="reason">
            {{ $t(`recovery.pausedReasons.${reason}`) }}
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
    </SheetContent>
  </Sheet>
</template>
