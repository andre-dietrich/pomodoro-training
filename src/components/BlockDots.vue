<script setup>
// App-Composite (§3.4): der Mikro-Workout-Fortschrittspunkte-Indikator, extrahiert aus
// TrainingView.vue's .block-progress__dots (Batch 1) - identisches Muster wurde zusätzlich in
// TodayView.vue's .today-timeline__dot dupliziert; beide Call-Sites werden auf diese eine
// Komponente umgestellt. `current` ist der 0-basierte Index des aktiven Blocks (-1 = keiner aktiv).
defineProps({
  total: { type: Number, required: true },
  current: { type: Number, default: -1 },
});
</script>

<template>
  <div class="flex gap-1">
    <span
      v-for="i in total"
      :key="i - 1"
      class="h-2 w-2 rounded-full bg-[var(--color-border)]"
      :class="{
        '!bg-primary': i - 1 < current,
        '!bg-transparent border-2 border-primary': i - 1 === current,
      }"
    />
  </div>
</template>
