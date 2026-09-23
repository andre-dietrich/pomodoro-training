<script setup>
import { computed, reactive, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { ChevronDown } from "@lucide/vue";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import {
  NumberField,
  NumberFieldContent,
  NumberFieldInput,
  NumberFieldDecrement,
  NumberFieldIncrement,
} from "@/components/ui/number-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useTrainingLogStore } from "../../stores/trainingLog.js";
import { useProfileStore } from "../../stores/profile.js";
import { toLocalDateString } from "../../domain/date.js";
import { formatDate } from "@/lib/format.js";

// Spec Phase 4 §4.3 "Du" + §3.1 ("Körperdaten-Formular → Fortschritt › Du 'Wiegen'-Sheet"): ersetzt
// die frühere Idee eines eigenen Body-Data-Formulars durch einen fokussierten Wiege-Sheet -
// Gewicht Pflicht, Fett/Wasser optional, weitere Umfänge hinter einem Collapsible. Schreibt direkt
// über `trainingLog.saveBodyMeasurement` (Task 3: einzige Quelle für bodyMeasurements) und mergt
// dabei mit einem eventuell schon vorhandenen Datensatz für den gewählten Tag, statt ihn zu
// überschreiben - die athlete-Store-Ableitung (§103) rechnet danach automatisch neu.
const props = defineProps({ open: { type: Boolean, default: false } });
const emit = defineEmits(["update:open"]);

const { t, locale } = useI18n();
const { toast } = useToast();
const trainingLog = useTrainingLogStore();
const profileStore = useProfileStore();

const DATE_OPTION_COUNT = 14;

function todayStr() {
  return toLocalDateString(new Date());
}

// §3.1: "Datum via Select der letzten 14 Tage" statt eines nativen Date-Inputs (Invariante: keine
// input type=date in src/**/*.vue). Review-Fund Task 25: Kalenderfeld-Arithmetik
// (Jahr/Monat/Tag - i) statt now - i·Tag_in_ms - letzteres überspringt/dupliziert bei einem
// DST-Wechsel innerhalb der 14 Tage einen lokalen Kalendertag, weil ein Tag dort nicht immer genau
// 24h Wanduhrzeit hat; `new Date(y, m, d - i)` lässt JS selbst über Monatsgrenzen/DST normalisieren.
const dateOptions = computed(() => {
  const now = new Date();
  const options = [];
  for (let i = 0; i < DATE_OPTION_COUNT; i++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    options.push({
      value: toLocalDateString(date),
      label: i === 0 ? t("common.today") : formatDate(date, locale.value, { style: "weekday" }),
    });
  }
  return options;
});

const selectedDate = ref(todayStr());

const form = reactive({
  body_mass_kg: null,
  body_fat_percent: null,
  water_percent: null,
  waist_cm: null,
  chest_cm: null,
  upper_arm_cm: null,
  thigh_cm: null,
});

// Vorbelegung fürs erste Wiegen des Tages: letzte bekannte Messung, sonst die Onboarding-Baseline -
// nur solange für "heute" noch kein eigener Messwert existiert (siehe loadFormForDate unten).
const latestKnownWeight = computed(
  () => trainingLog.latestBodyMeasurement?.body_mass_kg ?? profileStore.data?.body_mass_kg ?? null,
);

function loadFormForDate(dateStr) {
  const existing = trainingLog.bodyMeasurements.find((m) => m.date === dateStr) ?? null;
  form.body_mass_kg = existing?.body_mass_kg ?? (dateStr === todayStr() ? latestKnownWeight.value : null);
  form.body_fat_percent = existing?.body_fat_percent ?? null;
  form.water_percent = existing?.water_percent ?? null;
  form.waist_cm = existing?.waist_cm ?? null;
  form.chest_cm = existing?.chest_cm ?? null;
  form.upper_arm_cm = existing?.upper_arm_cm ?? null;
  form.thigh_cm = existing?.thigh_cm ?? null;
}

watch(
  () => props.open,
  (open) => {
    if (!open) return;
    selectedDate.value = todayStr();
    loadFormForDate(selectedDate.value);
  },
);

watch(selectedDate, (dateStr) => loadFormForDate(dateStr));

const canSave = computed(() => form.body_mass_kg != null);

async function save() {
  if (!canSave.value) return;
  const existing = trainingLog.bodyMeasurements.find((m) => m.date === selectedDate.value) ?? {};
  await trainingLog.saveBodyMeasurement({
    ...existing,
    date: selectedDate.value,
    body_mass_kg: form.body_mass_kg,
    body_fat_percent: form.body_fat_percent,
    water_percent: form.water_percent,
    waist_cm: form.waist_cm,
    chest_cm: form.chest_cm,
    upper_arm_cm: form.upper_arm_cm,
    thigh_cm: form.thigh_cm,
  });
  toast({ title: t("common.saved"), variant: "success" });
  emit("update:open", false);
}
</script>

<template>
  <Sheet :open="open" @update:open="$emit('update:open', $event)">
    <SheetContent side="bottom">
      <SheetHeader class="text-left">
        <SheetTitle>{{ $t("athlete.weighIn.title") }}</SheetTitle>
        <SheetDescription class="sr-only">{{ $t("athlete.weighIn.description") }}</SheetDescription>
      </SheetHeader>

      <div class="flex flex-col gap-4">
        <div class="flex flex-col gap-1">
          <label class="metric-label" for="weighin-date">{{ $t("athlete.weighIn.date") }}</label>
          <Select v-model="selectedDate">
            <SelectTrigger id="weighin-date" class="h-11 w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem v-for="opt in dateOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div class="flex flex-col gap-1">
          <label class="metric-label" for="weighin-weight">{{ $t("athlete.weighIn.weight") }}</label>
          <NumberField id="weighin-weight" v-model="form.body_mass_kg" :min="20" :step="0.1">
            <NumberFieldContent>
              <NumberFieldDecrement />
              <NumberFieldInput />
              <NumberFieldIncrement />
            </NumberFieldContent>
          </NumberField>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="flex flex-col gap-1">
            <label class="metric-label" for="weighin-fat">{{ $t("athlete.weighIn.bodyFat") }}</label>
            <NumberField id="weighin-fat" v-model="form.body_fat_percent" :min="0" :max="80" :step="0.1">
              <NumberFieldContent>
                <NumberFieldDecrement />
                <NumberFieldInput />
                <NumberFieldIncrement />
              </NumberFieldContent>
            </NumberField>
          </div>
          <div class="flex flex-col gap-1">
            <label class="metric-label" for="weighin-water">{{ $t("athlete.weighIn.water") }}</label>
            <NumberField id="weighin-water" v-model="form.water_percent" :min="0" :max="80" :step="0.1">
              <NumberFieldContent>
                <NumberFieldDecrement />
                <NumberFieldInput />
                <NumberFieldIncrement />
              </NumberFieldContent>
            </NumberField>
          </div>
        </div>

        <Collapsible>
          <CollapsibleTrigger
            class="flex min-h-11 w-full items-center justify-between gap-2 text-sm font-medium text-muted-foreground [&[data-state=open]>svg]:rotate-180"
          >
            {{ $t("athlete.weighIn.moreMeasurements") }}
            <ChevronDown class="h-4 w-4 shrink-0 transition-transform duration-200" aria-hidden="true" />
          </CollapsibleTrigger>
          <CollapsibleContent class="grid grid-cols-2 gap-3 pt-3">
            <div class="flex flex-col gap-1">
              <label class="metric-label" for="weighin-waist">{{ $t("athlete.weighIn.waist") }}</label>
              <NumberField id="weighin-waist" v-model="form.waist_cm" :min="0" :step="0.5">
                <NumberFieldContent><NumberFieldDecrement /><NumberFieldInput /><NumberFieldIncrement /></NumberFieldContent>
              </NumberField>
            </div>
            <div class="flex flex-col gap-1">
              <label class="metric-label" for="weighin-chest">{{ $t("athlete.weighIn.chest") }}</label>
              <NumberField id="weighin-chest" v-model="form.chest_cm" :min="0" :step="0.5">
                <NumberFieldContent><NumberFieldDecrement /><NumberFieldInput /><NumberFieldIncrement /></NumberFieldContent>
              </NumberField>
            </div>
            <div class="flex flex-col gap-1">
              <label class="metric-label" for="weighin-arm">{{ $t("athlete.weighIn.upperArm") }}</label>
              <NumberField id="weighin-arm" v-model="form.upper_arm_cm" :min="0" :step="0.5">
                <NumberFieldContent><NumberFieldDecrement /><NumberFieldInput /><NumberFieldIncrement /></NumberFieldContent>
              </NumberField>
            </div>
            <div class="flex flex-col gap-1">
              <label class="metric-label" for="weighin-thigh">{{ $t("athlete.weighIn.thigh") }}</label>
              <NumberField id="weighin-thigh" v-model="form.thigh_cm" :min="0" :step="0.5">
                <NumberFieldContent><NumberFieldDecrement /><NumberFieldInput /><NumberFieldIncrement /></NumberFieldContent>
              </NumberField>
            </div>
          </CollapsibleContent>
        </Collapsible>
      </div>

      <Button type="button" size="lg" class="w-full" :disabled="!canSave" @click="save">
        {{ $t("athlete.weighIn.save") }}
      </Button>
    </SheetContent>
  </Sheet>
</template>
