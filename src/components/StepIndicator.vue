<script setup>
defineProps({
  current: { type: Number, required: true },
  total: { type: Number, required: true },
});
</script>

<template>
  <div class="step-indicator">
    <div class="step-indicator__track">
      <div class="step-indicator__fill" :style="{ width: `${(current / total) * 100}%` }" />
    </div>
    <p class="step-indicator__label">{{ $t("common.stepOf", { current, total }) }}</p>
  </div>
</template>

<style scoped>
.step-indicator {
  margin-bottom: var(--space-4);
}

.step-indicator__track {
  height: 4px;
  border-radius: 2px;
  background: var(--color-border);
  overflow: hidden;
}

.step-indicator__fill {
  height: 100%;
  background: var(--color-accent);
  transition: width 0.2s ease;
}

.step-indicator__label {
  margin-top: var(--space-1);
  font-size: var(--font-size-xs);
  color: var(--color-text-muted);
}
</style>
