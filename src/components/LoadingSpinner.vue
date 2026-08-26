<script setup></script>

<template>
  <div class="loading-spinner" role="status">
    <span class="loading-spinner__circle" aria-hidden="true"></span>
    <span class="loading-spinner__label">{{ $t("common.loading") }}</span>
  </div>
</template>

<style scoped>
.loading-spinner {
  display: flex;
  justify-content: center;
  padding: var(--space-8) 0;
}

.loading-spinner__circle {
  width: 2rem;
  height: 2rem;
  border: 3px solid var(--color-border);
  border-top-color: var(--color-text-muted);
  border-radius: 50%;
  animation: loading-spinner-rotate 0.8s linear infinite;
}

.loading-spinner__label {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
}

@keyframes loading-spinner-rotate {
  to {
    transform: rotate(360deg);
  }
}
</style>
