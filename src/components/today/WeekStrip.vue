<script setup>
import { Check, Minus } from "@lucide/vue";
import { cn } from "@/lib/utils";

// Spec §4.1 Punkt 2 / §3.1 ("Kalender-Wochengrid → Heute-Wochenstreifen"): Mo–So der laufenden
// Woche als reine Zustandsanzeige. Die Zustände (done/partial/planned/rest) leitet die View aus
// Plan + Sessions ab - diese Komponente zeichnet nur und meldet den angetippten Tag.
// days: [{ date: "YYYY-MM-DD", letter, label, state: "done"|"partial"|"planned"|"rest", isToday }]
defineProps({
  days: { type: Array, required: true },
});
defineEmits(["select"]);

function dotClass(day) {
  return cn(
    "flex h-7 w-7 items-center justify-center rounded-full",
    day.state === "done" && "bg-primary text-primary-foreground",
    // Halber Ring: zwei Seiten in Akzentfarbe, um 45° gedreht -> rechte Hälfte gefüllt.
    day.state === "partial" && "rotate-45 border-2 border-border border-t-primary border-r-primary",
    day.state === "planned" && "border-2 border-border",
    day.state === "rest" && "text-muted-foreground",
    day.isToday && "ring-2 ring-primary ring-offset-2 ring-offset-background",
  );
}
</script>

<template>
  <ol class="grid grid-cols-7 gap-1" :aria-label="$t('today.weekStrip.label')">
    <li v-for="day in days" :key="day.date">
      <button
        type="button"
        class="flex min-h-14 w-full flex-col items-center gap-1.5 rounded-lg py-1 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        :aria-label="`${day.label}: ${$t(`today.weekStrip.state.${day.state}`)}`"
        :aria-current="day.isToday ? 'date' : undefined"
        @click="$emit('select', day.date)"
      >
        <span :class="cn('text-xs', day.isToday ? 'font-semibold text-foreground' : 'text-muted-foreground')">
          {{ day.letter }}
        </span>
        <span :class="dotClass(day)" aria-hidden="true">
          <Check v-if="day.state === 'done'" class="h-4 w-4" :stroke-width="3" />
          <Minus v-else-if="day.state === 'rest'" class="h-4 w-4" />
        </span>
      </button>
    </li>
  </ol>
</template>
