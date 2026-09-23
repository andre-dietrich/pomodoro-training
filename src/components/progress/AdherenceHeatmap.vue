<script setup>
defineProps({
  days: { type: Array, required: true }, // [{ date, ratio: number|null }]
});

function levelClass(ratio) {
  if (ratio == null) return "heatmap__cell--rest";
  if (ratio >= 0.9) return "heatmap__cell--full";
  if (ratio >= 0.5) return "heatmap__cell--partial";
  if (ratio > 0) return "heatmap__cell--low";
  return "heatmap__cell--none";
}

function dayLabel(dateStr) {
  return Number(dateStr.slice(8, 10));
}
</script>

<template>
  <div class="heatmap">
    <div v-for="day in days" :key="day.date" class="heatmap__cell" :class="levelClass(day.ratio)" :title="day.date">
      {{ dayLabel(day.date) }}
    </div>
  </div>
</template>

<style scoped>
.heatmap {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
}

.heatmap__cell {
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  font-size: var(--font-size-xs);
  color: var(--color-text-muted);
}

.heatmap__cell--rest {
  background: transparent;
  border: 1px dashed var(--color-border);
}

.heatmap__cell--none {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
}

.heatmap__cell--low {
  background: color-mix(in srgb, var(--color-accent) 25%, var(--color-surface));
}

.heatmap__cell--partial {
  background: color-mix(in srgb, var(--color-accent) 55%, var(--color-surface));
  color: var(--color-accent-contrast);
}

.heatmap__cell--full {
  background: var(--color-accent);
  color: var(--color-accent-contrast);
}
</style>
