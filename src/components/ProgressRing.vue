<script setup>
import { computed } from "vue";

// Mockup-Brief 2026-08-28, Designer-Vorschlag Batch 1 Abschnitt 3: generische SVG-Ring-Primitive,
// reines stroke-dasharray/stroke-dashoffset, keine neue Dependency. Erster Verwendungsort:
// RestTimer.vue. Weitere Verwendungsorte (Score-Ring) folgen erst ab Batch 2+.
const props = defineProps({
  percent: { type: Number, required: true }, // 0..1
  size: { type: Number, default: 64 },
  strokeWidth: { type: Number, default: 6 },
  color: { type: String, default: "var(--color-accent)" },
});

const center = computed(() => props.size / 2);
const radius = computed(() => (props.size - props.strokeWidth) / 2);
const circumference = computed(() => 2 * Math.PI * radius.value);
const clampedPercent = computed(() => Math.min(1, Math.max(0, props.percent)));
const dashOffset = computed(() => circumference.value * (1 - clampedPercent.value));
</script>

<template>
  <div class="progress-ring" :style="{ width: `${size}px`, height: `${size}px` }">
    <svg :width="size" :height="size" role="presentation">
      <circle
        :cx="center"
        :cy="center"
        :r="radius"
        fill="none"
        stroke="var(--color-border)"
        :stroke-width="strokeWidth"
      />
      <circle
        :cx="center"
        :cy="center"
        :r="radius"
        fill="none"
        :stroke="color"
        :stroke-width="strokeWidth"
        stroke-linecap="round"
        :stroke-dasharray="circumference"
        :stroke-dashoffset="dashOffset"
        :transform="`rotate(-90 ${center} ${center})`"
        class="progress-ring__fill"
      />
    </svg>
    <div class="progress-ring__content">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.progress-ring {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.progress-ring__fill {
  transition: stroke-dashoffset 200ms linear;
}

@media (prefers-reduced-motion: reduce) {
  .progress-ring__fill {
    transition: none;
  }
}

.progress-ring__content {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
