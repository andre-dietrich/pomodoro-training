<script setup>
// Mockup-Brief 2026-08-28, Designer-Vorschlag Batch 1 Abschnitt 4: aus TodayView.vue ausgelagert
// (reiner Markup-Umzug, gleiche Props/Zustände), Farbe auf --color-streak* umgestellt.
// Batch 2 Punkt 3: dritte visuelle Variante "pausiert" (lange, durchgehend geschützte Pause,
// siehe domain/progress.js#isStreakPaused) - gedämpft wie der neutrale Zustand
// (--color-text-muted), Pause-Icon statt Flamme, Text statt Zahl.
defineProps({
  streakDays: { type: Number, required: true },
  deloadActive: { type: Boolean, default: false },
  paused: { type: Boolean, default: false },
});
</script>

<template>
  <div
    class="streak-badge"
    :class="{ 'streak-badge--active': streakDays > 0 && !deloadActive && !paused, 'streak-badge--paused': paused }"
  >
    <svg
      v-if="!paused"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path
        d="M12 3c1 3-3 4-3 7a3 3 0 0 0 6 0c0-1-1-2-1-2 1 2 2 3 2 5a4 4 0 0 1-8 0c0-4 3-5 3-9 0-.5.3-1 1-1z"
        opacity="0.15"
      />
      <path
        d="M12 3c1 3-3 4-3 7a3 3 0 0 0 6 0c0-1-1-2-1-2 1 2 2 3 2 5a4 4 0 0 1-8 0c0-4 3-5 3-9 0-.5.3-1 1-1z"
        fill="none"
      />
    </svg>
    <svg
      v-else
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <rect x="6" y="4" width="4" height="16" rx="1" />
      <rect x="14" y="4" width="4" height="16" rx="1" />
    </svg>
    <span class="metric-value">
      {{
        paused
          ? $t("today.streak.paused")
          : deloadActive
            ? $t("today.streak.deload")
            : $t("today.streak.days", { count: streakDays })
      }}
    </span>
  </div>
</template>

<style scoped>
.streak-badge {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  padding: var(--space-1) var(--space-3);
  border-radius: var(--radius-pill);
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
  font-size: 0.9rem;
}

/* §55: während einer Deload-Woche zeigt der Badge bewusst keinen Zähler/keine Erfolgsfarbe -
   sonst wirkt eine planmäßige Entlastungswoche wie ein Motivationseinbruch. Nicht anfassen. */
.streak-badge--active {
  color: var(--color-streak);
  background: var(--color-streak-bg);
  border-color: var(--color-streak-border);
  /* Batch 13 (catchier): dezenter Glow, gleiche "ein-Sonderfall-bekommt-Schatten"-Logik wie
     dem früheren Warn-/Erfolgs-Banner (Batch 1, seit Task 19 die shadcn Alert-Komponente) -
     nur der aktive Streak, kein pauschaler Card-Shadow. */
  box-shadow: 0 0 10px color-mix(in srgb, var(--color-streak) 30%, transparent);
}

/* Batch 2 Punkt 3: bewusst gleiche gedämpfte Optik wie der neutrale Default (kein neuer Token) -
   ehrlich, aber nicht bestrafend kommuniziert. */
.streak-badge--paused {
  color: var(--color-text-muted);
}
</style>
