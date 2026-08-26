<script setup>
const props = defineProps({
  exercise: { type: Object, required: true },
  open: { type: Boolean, default: false },
});
</script>

<template>
  <details class="exercise-steps" :open="open">
    <summary>{{ $t("exerciseSteps.summary") }}</summary>
    <ol>
      <li v-for="step in exercise.variations[0].steps" :key="step.order">
        {{ $t(step.instructionKey) }}
      </li>
    </ol>
  </details>
</template>

<style scoped>
.exercise-steps {
  font-size: 0.85rem;
  color: var(--color-text-muted);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  padding: var(--space-2) var(--space-3);
}

summary {
  cursor: pointer;
  color: var(--color-accent);
}

ol {
  margin: var(--space-2) 0 0;
  padding-left: var(--space-4);
  max-height: 3.25rem;
  overflow-y: auto;
}
</style>
