<script setup>
// Mockup-Brief 2026-08-28, Batch 2 Punkt 4: Streak-Meilenstein-Badge (7/30/100 Tage). Reines
// SVG/CSS (Lorbeer-Icon), kein neues Bild-Asset. Nur an dem Tag sichtbar, an dem
// domain/gamification.js#getStreakMilestone einen exakten Treffer liefert - kein Dauerzustand,
// daher gibt es hier keine eigene Sichtbarkeits-Logik, das übernimmt der v-if beim Aufrufer.
defineProps({
  milestone: { type: Number, required: true },
});
</script>

<template>
  <div class="streak-milestone-badge" role="status">
    <svg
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
      <path d="M12 2.5l2.35 4.76 5.25.76-3.8 3.7.9 5.23L12 14.5l-4.7 2.45.9-5.23-3.8-3.7 5.25-.76L12 2.5z" />
    </svg>
    <span class="metric-value">{{ $t("gamification.streakMilestone", { count: milestone }) }}</span>
  </div>
</template>

<style scoped>
.streak-milestone-badge {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  padding: var(--space-1) var(--space-3);
  border-radius: var(--radius-pill);
  background: var(--color-gold-bg);
  color: var(--color-gold);
  border: 1px solid var(--color-gold-border);
  font-size: 0.9rem;
}
</style>
