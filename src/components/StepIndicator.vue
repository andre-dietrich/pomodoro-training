<script setup>
// App-Composite (§3.4), restyled for Task 29 (Spec §4.6): dots instead of a progress bar, still
// shared with BaselineAssistantView.vue/BenchmarkView.vue (unchanged current/total contract). The
// optional `label` lets a caller supply its own translated "Schritt x von y" text (OnboardingView.vue
// uses `onboarding.step`); every other caller keeps the previous default (`common.stepOf`).
defineProps({
  current: { type: Number, required: true },
  total: { type: Number, required: true },
  label: { type: String, default: null },
});
</script>

<template>
  <div class="mb-4 flex flex-col items-center gap-2">
    <div class="flex items-center gap-1.5" role="presentation">
      <span
        v-for="i in total"
        :key="i"
        class="h-1.5 rounded-full transition-all"
        :class="i <= current ? 'w-4 bg-primary' : 'w-1.5 bg-border'"
      />
    </div>
    <p class="text-xs text-muted-foreground">{{ label ?? $t("common.stepOf", { current, total }) }}</p>
  </div>
</template>
