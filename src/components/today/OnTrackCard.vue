<script setup>
import { computed } from "vue";
import { RouterLink } from "vue-router";
import { ChevronRight, Target } from "@lucide/vue";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// Spec §4.1 Punkt 6: das EINE Motivationselement auf Heute (ersetzt Punkte-Chip, Wochenringe und
// Schnellübersicht). `status` ist ein GoalStatus (§106/§107) oder "SET_GOAL"/"NEED_DATA" - Statuswort
// und Satz formatiert die View aus projectionsStore.todayChip.
const props = defineProps({
  status: { type: String, required: true },
  statusText: { type: String, required: true },
  sentence: { type: String, default: null },
});

const TONE = {
  ACHIEVED: "text-[var(--color-success)]",
  AHEAD: "text-[var(--color-success)]",
  ON_TRACK: "text-[var(--color-success)]",
  BEHIND: "text-[var(--color-warning)]",
};

const toneClass = computed(() => TONE[props.status] ?? "text-primary");
</script>

<template>
  <RouterLink
    to="/progress/forecast"
    class="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
  >
    <Card class="transition-colors hover:bg-muted/40">
      <CardContent class="flex min-h-14 items-center gap-3 p-4">
        <Target :class="cn('h-6 w-6 shrink-0', toneClass)" aria-hidden="true" />
        <div class="flex min-w-0 flex-1 flex-col gap-0.5">
          <span :class="cn('text-base font-semibold', toneClass)">{{ statusText }}</span>
          <span v-if="sentence" class="text-sm text-muted-foreground">{{ sentence }}</span>
        </div>
        <ChevronRight class="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </CardContent>
    </Card>
  </RouterLink>
</template>
