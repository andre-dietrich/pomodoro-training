<script setup>
import { Crown } from "@lucide/vue";

// Mockup-Brief 2026-08-28, Batch 2 Punkt 4: Streak-Meilenstein-Badge (7/30/100 Tage). lucide-Sweep
// (Task 19): war ein handgerolltes Lorbeer-/Stern-SVG, jetzt lucide Crown (gleiche "besonderer
// Moment"-Bedeutung wie das Krone-Icon auf TodayView's Wochen-Bestwert-Tag). Nur an dem Tag
// sichtbar, an dem domain/gamification.js#getStreakMilestone einen exakten Treffer liefert - kein
// Dauerzustand, daher gibt es hier keine eigene Sichtbarkeits-Logik, das übernimmt der v-if beim
// Aufrufer.
defineProps({
  milestone: { type: Number, required: true },
});
</script>

<template>
  <div class="streak-milestone-badge" role="status">
    <Crown width="16" height="16" fill="currentColor" aria-hidden="true" />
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
