<script setup>
import ExercisePose from "../ExercisePose.vue";
import { Card } from "@/components/ui/card";
import { ChevronRight, CircleCheck } from "@lucide/vue";

// Task 30 (Spec §4.7): eine der sieben Assessment-Kacheln im Hub - Thumbnail, Name und bei
// erledigtem Test Haken + Ergebnis-Zeile ("12 Wdh" / "20 kg × 8 · RIR 1", fertig formatiert vom
// Aufrufer). Die ganze Kachel ist der Button; erledigte Kacheln lassen sich erneut öffnen.
defineProps({
  name: { type: String, required: true },
  exercise: { type: Object, required: true },
  sex: String,
  done: { type: Boolean, default: false },
  resultText: { type: String, default: null },
});
defineEmits(["select"]);
</script>

<template>
  <Card class="overflow-hidden">
    <button
      type="button"
      class="flex w-full min-h-18 items-center gap-3 p-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
      @click="$emit('select')"
    >
      <ExercisePose :exercise="exercise" :sex="sex" target thumbnail class="h-14 w-14 shrink-0 rounded-lg border bg-[#f4f6fb] p-1" />
      <span class="flex min-w-0 flex-1 flex-col gap-0.5">
        <span class="line-clamp-2 text-base font-medium leading-tight">{{ name }}</span>
        <span v-if="done" class="metric-value truncate text-sm text-muted-foreground">{{ resultText }}</span>
        <span v-else class="text-sm text-muted-foreground">{{ $t("assessment.tile.open") }}</span>
      </span>
      <CircleCheck v-if="done" class="h-6 w-6 shrink-0 text-[var(--color-success)]" :aria-label="$t('common.finish')" />
      <ChevronRight v-else class="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </button>
  </Card>
</template>
