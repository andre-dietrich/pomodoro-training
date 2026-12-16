<script setup>
import { computed } from "vue";
import { Circle, CircleCheck, CircleDot, Leaf } from "@lucide/vue";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import EmptyState from "../EmptyState.vue";

// Spec §3.1 ("Kalender-Wochengrid → ... DaySheet"): Blöcke eines Tages mit Uhrzeit-Select
// (08:00–18:00, 15-min-Schritte, damit der 45-min-Standardabstand aus §24 im Raster liegt).
// Persistenz macht die View (scheduleStore.setOverride) - hier nur Anzeige + `change-time`-Event.
// blocks: [{ exercise_id, scheduled_time, status: "done"|"current"|"upcoming" }]
const props = defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, required: true },
  description: { type: String, default: null },
  blocks: { type: Array, default: () => [] },
  // false für vergangene Tage: Uhrzeiten nur anzeigen, nicht ändern.
  editable: { type: Boolean, default: true },
});
defineEmits(["update:open", "change-time"]);

const BASE_TIMES = (() => {
  const times = [];
  for (let minutes = 8 * 60; minutes <= 18 * 60; minutes += 15) {
    times.push(`${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`);
  }
  return times;
})();

// Früher gespeicherte Verschiebungen können neben dem Raster liegen - die aktuelle Zeit eines Blocks
// wird deshalb zusätzlich angeboten, sonst zeigte das Select für diesen Block keinen Wert.
function timeOptions(current) {
  if (!current || BASE_TIMES.includes(current)) return BASE_TIMES;
  return [...BASE_TIMES, current].sort();
}

const STATUS_ICON = { done: CircleCheck, current: CircleDot, upcoming: Circle };

const sortedBlocks = computed(() =>
  [...props.blocks].sort((a, b) => a.scheduled_time.localeCompare(b.scheduled_time)),
);
</script>

<template>
  <Sheet :open="open" @update:open="$emit('update:open', $event)">
    <SheetContent side="bottom">
      <SheetHeader class="text-left">
        <SheetTitle>{{ title }}</SheetTitle>
        <SheetDescription v-if="description">{{ description }}</SheetDescription>
      </SheetHeader>

      <EmptyState v-if="sortedBlocks.length === 0" :icon="Leaf" :title="$t('today.daySheet.restText')" />

      <template v-else>
        <p v-if="!editable" class="text-sm text-muted-foreground">{{ $t("today.daySheet.pastHint") }}</p>
        <ul class="flex flex-col divide-y divide-border">
          <li v-for="block in sortedBlocks" :key="block.exercise_id" class="flex min-h-14 items-center gap-3 py-2">
            <component
              :is="STATUS_ICON[block.status]"
              :class="['h-5 w-5 shrink-0', block.status === 'upcoming' ? 'text-muted-foreground' : 'text-primary']"
              :aria-label="$t(`today.slots.status.${block.status}`)"
            />
            <span class="min-w-0 flex-1 truncate text-base">{{ $t(`exercises.${block.exercise_id}.name`) }}</span>
            <Select
              :disabled="!editable"
              :model-value="block.scheduled_time"
              @update:model-value="(time) => $emit('change-time', { exerciseId: block.exercise_id, time })"
            >
              <SelectTrigger
                class="h-11 w-28 shrink-0 metric-value"
                :aria-label="$t('today.daySheet.timeFor', { exercise: $t(`exercises.${block.exercise_id}.name`) })"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="time in timeOptions(block.scheduled_time)" :key="time" :value="time">{{ time }}</SelectItem>
              </SelectContent>
            </Select>
          </li>
        </ul>
      </template>
    </SheetContent>
  </Sheet>
</template>
