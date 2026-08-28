<script setup>
defineProps({
  title: { type: String, default: "" },
  icon: { type: String, default: "⚠️" },
  variant: { type: String, default: "warning" }, // "warning" | "caution" | "critical" | "success"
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

/* §56: "caution" is the non-blocking Pain 3-4 ("anpassen") state - same amber tone as "warning"
   (no new token), just a distinct semantic name so callers can tell it apart from other warnings. */
.safety-banner--warning,
.safety-banner--caution {
  background: var(--color-warning-bg);
  border: 1px solid var(--color-warning-border);
  color: var(--color-warning);
}

.safety-banner--critical {
  background: var(--color-danger-bg);
  border: 1px solid var(--color-danger-border);
  color: var(--color-danger-border);
}

/* Reserved for genuine achievement moments (new PR, gamification point toast) - the one variant that
   gets a shadow, so the one-off "this is special" moment lifts slightly off the otherwise flat/
   shadowless surfaces. Mockup-Brief 2026-08-28, Designer-Vorschlag Batch 1 Abschnitt 6: stays
   --color-success (green), the same confirmation color as everywhere else in the app - it must not
   pick up the new --color-streak (orange/flame) hue, which is reserved for streak-specific UI. No
   dedicated --color-success-bg/-border tokens exist yet (out of this batch's scope), so the
   background/border are derived locally via color-mix() instead of adding new global tokens. */
.safety-banner--success {
  background: color-mix(in srgb, var(--color-success) 15%, var(--color-surface));
  border: 1px solid var(--color-success);
  color: var(--color-success);
  box-shadow: var(--shadow-md);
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
