<script setup>
defineProps({
  title: { type: String, default: "" },
  icon: { type: String, default: "⚠️" },
  variant: { type: String, default: "warning" }, // "warning" | "critical"
});
</script>

<template>
  <div class="safety-banner" :class="`safety-banner--${variant}`" role="alert">
    <span class="safety-banner__icon" aria-hidden="true">{{ icon }}</span>
    <div class="safety-banner__body">
      <strong v-if="title">{{ title }}</strong>
      <slot />
    </div>
  </div>
</template>

<style scoped>
.safety-banner {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  padding: var(--space-3);
  border-radius: var(--radius);
}

.safety-banner--warning {
  background: var(--color-warning-bg);
  border: 1px solid var(--color-warning-border);
  color: var(--color-warning);
}

.safety-banner--critical {
  background: var(--color-danger-bg);
  border: 1px solid var(--color-danger-border);
  color: var(--color-danger-border);
}

.safety-banner__icon {
  font-size: 1.25rem;
  line-height: 1;
}

.safety-banner__body {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}
</style>
