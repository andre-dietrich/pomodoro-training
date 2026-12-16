<script setup>
// Spec Phase 4 §4.5 / §3.1 ("Wochentyp A/B → Mehr › Zeitplan als Krafttag/Volumentag/Ruhetag"): eine
// 7-Zeilen-Übersicht der laufenden Woche (Mo–So), Tap auf einen Trainingstag öffnet dasselbe DaySheet
// wie Heute (Task 22) - Uhrzeiten bleiben über denselben scheduleOverrides-Pfad editierbar, vergangene
// Tage read-only. Der Wochenrhythmus selbst (welcher Tag A/B/Ruhetag ist) ist in dieser Version fest
// verdrahtet (domain/planGenerator.getDayType) - reine Anzeige + Zeit-Verschiebung, kein Editor dafür.
// Ausnahme: ein Ruhetag mit "Trotzdem trainieren" erscheint als Trainingstag (calendar.resolveDayType).
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { Info, ChevronLeft, ChevronRight } from "@lucide/vue";
import { useEquipmentStore } from "../../stores/equipment.js";
import { usePlanStore } from "../../stores/plan.js";
import { useScheduleStore } from "../../stores/schedule.js";
import { useTrainingLogStore } from "../../stores/trainingLog.js";
import { useExerciseAvailabilityStore } from "../../stores/exerciseAvailability.js";
import { planForDate, resolveDayType } from "../../domain/calendar.js";
import { toLocalDateString, startOfWeek } from "../../domain/date.js";
import { formatDate } from "@/lib/format.js";
import PageHeader from "../../components/PageHeader.vue";
import DaySheet from "../../components/today/DaySheet.vue";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const { t, locale } = useI18n();
const router = useRouter();
const equipmentStore = useEquipmentStore();
const planStore = usePlanStore();
const scheduleStore = useScheduleStore();
const trainingLog = useTrainingLogStore();
const availabilityStore = useExerciseAvailabilityStore();

const loading = ref(true);
const todayDateStr = toLocalDateString(new Date());

function dateFromStr(dateStr) {
  return new Date(`${dateStr}T00:00:00`);
}

// Heute: planStore.blocks (inkl. Overrides + Ausschlüsse, wie Heute/TodayView.vue); andere Tage:
// dieselbe Pipeline direkt über domain/calendar.planForDate.
function blocksForDate(dateStr) {
  if (dateStr === todayDateStr) return planStore.blocks;
  return planForDate(dateFromStr(dateStr), equipmentStore.data, scheduleStore.overrides, [
    ...availabilityStore.excluded.keys(),
  ]);
}

const weekDays = computed(() => {
  const weekStart = startOfWeek(new Date());
  const shortFormatter = new Intl.DateTimeFormat(locale.value, { weekday: "short" });
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + i);
    const dateStr = toLocalDateString(date);
    const dayType = resolveDayType(date, scheduleStore.overrides);
    const blocks = dayType === null ? [] : blocksForDate(dateStr);
    const times = blocks.map((b) => b.scheduled_time).sort();
    return {
      date: dateStr,
      shortLabel: shortFormatter.format(date).replace(/\.$/, ""),
      dayType,
      unitsCount: blocks.length,
      timeRange: times.length > 1 ? `${times[0]}–${times.at(-1)}` : times[0],
    };
  });
});

function blockStatus(block, dateStr) {
  if (trainingLog.completedExerciseIdsFor(dateStr).includes(block.exercise_id)) return "done";
  if (dateStr === todayDateStr && block.exercise_id === planStore.nextBlock?.exercise_id) return "current";
  return "upcoming";
}

const daySheetDate = ref(null);
const daySheetOpen = ref(false);

const daySheet = computed(() => {
  if (!daySheetDate.value) return { title: "", description: "", blocks: [], editable: false };
  const date = dateFromStr(daySheetDate.value);
  const dayType = resolveDayType(date, scheduleStore.overrides);
  const blocks = dayType === null ? [] : blocksForDate(daySheetDate.value);
  return {
    title: formatDate(date, locale.value, { style: "weekday" }),
    editable: daySheetDate.value >= todayDateStr,
    description: t(`schedule.dayType.${dayType ?? "rest"}`),
    blocks: blocks.map((block) => ({ ...block, status: blockStatus(block, daySheetDate.value) })),
  };
});

function openDaySheet(dateStr) {
  daySheetDate.value = dateStr;
  daySheetOpen.value = true;
}

async function changeTime({ exerciseId, time }) {
  const dateStr = daySheetDate.value;
  if (!dateStr) return;
  await scheduleStore.setOverride(dateStr, exerciseId, time);
  if (dateStr === todayDateStr) await planStore.loadToday(equipmentStore.data);
}

onMounted(async () => {
  try {
    await equipmentStore.load();
    await availabilityStore.load();
    await trainingLog.load();
    await planStore.loadToday(equipmentStore.data);
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="flex flex-col gap-5">
    <div class="flex items-center gap-2">
      <Button variant="ghost" size="icon" :aria-label="$t('common.back')" @click="router.push('/more')">
        <ChevronLeft class="h-5 w-5" aria-hidden="true" />
      </Button>
      <PageHeader :title="$t('schedule.title')" class="flex-1" />
    </div>

    <template v-if="loading">
      <Card>
        <CardContent class="flex flex-col gap-1 p-4">
          <template v-for="n in 7" :key="n">
            <div class="flex min-h-14 w-full items-center gap-3 py-2">
              <Skeleton class="h-4 w-8 shrink-0" />
              <div class="flex min-w-0 flex-1 flex-col gap-1.5">
                <Skeleton class="h-4 w-24" />
                <Skeleton class="h-3 w-40" />
              </div>
            </div>
            <Separator v-if="n < 7" />
          </template>
        </CardContent>
      </Card>
      <span class="sr-only">{{ $t("common.loading") }}</span>
    </template>

    <Card v-else>
      <CardContent class="flex flex-col gap-1 p-4">
        <template v-for="(day, index) in weekDays" :key="day.date">
          <button
            type="button"
            class="flex min-h-14 w-full items-center gap-3 py-2 text-left disabled:cursor-default"
            :disabled="day.dayType === null"
            @click="day.dayType !== null && openDaySheet(day.date)"
          >
            <span class="w-8 shrink-0 text-sm font-medium text-muted-foreground">{{ day.shortLabel }}</span>
            <div class="flex min-w-0 flex-1 flex-col">
              <span class="text-base">{{ t(`schedule.dayType.${day.dayType ?? "rest"}`) }}</span>
              <span v-if="day.dayType !== null" class="text-sm text-muted-foreground">
                <template v-if="day.timeRange">{{ day.timeRange }} · </template>{{ t("schedule.units", { n: day.unitsCount }, day.unitsCount) }}
              </span>
            </div>
            <ChevronRight v-if="day.dayType !== null" class="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </button>
          <Separator v-if="index < weekDays.length - 1" />
        </template>
      </CardContent>
    </Card>

    <Alert v-if="!loading" variant="info">
      <template #icon><Info /></template>
      <AlertDescription>{{ $t("schedule.rhythmNote") }}</AlertDescription>
    </Alert>

    <DaySheet
      v-model:open="daySheetOpen"
      :title="daySheet.title"
      :description="daySheet.description"
      :blocks="daySheet.blocks"
      :editable="daySheet.editable"
      @change-time="changeTime"
    />
  </div>
</template>
