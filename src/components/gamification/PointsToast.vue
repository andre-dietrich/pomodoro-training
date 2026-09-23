<script setup>
import { watch } from "vue";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CircleCheck } from "@lucide/vue";

// Mockup-Brief 2026-08-28, Designer-Vorschlag Batch 1 Abschnitt 6: baut auf Alert
// (variant="success") auf statt neuer Optik, bleibt --color-success (Grün). Nur bei points > 0
// gefeuert (Trainer-Vorschlag Abschnitt 1 + Auflösung der offenen Fragen Punkt 4: bei
// pain === "severe" liefert calculatePointsForSet 0, der Aufrufer zeigt diesen Toast dann gar nicht
// erst an - die bestehende Pain-Stop-Alert bleibt die einzige sichtbare Meldung).
const props = defineProps({
  show: { type: Boolean, default: false },
  points: { type: Number, default: 0 },
  streakDays: { type: Number, default: 0 },
});
const emit = defineEmits(["dismiss"]);

const AUTO_DISMISS_MS = 2500;
let timer = null;

watch(
  () => props.show,
  (visible) => {
    clearTimeout(timer);
    if (visible) timer = setTimeout(() => emit("dismiss"), AUTO_DISMISS_MS);
  },
);
</script>

<template>
  <div v-if="show" class="points-toast" role="status">
    <Alert variant="success">
      <template #icon><CircleCheck /></template>
      <AlertDescription>{{ $t("gamification.pointsToast", { points, streak: streakDays }) }}</AlertDescription>
    </Alert>
    <div class="points-toast__confetti" aria-hidden="true">
      <span v-for="i in 10" :key="i" class="points-toast__confetti-piece" :class="`points-toast__confetti-piece--${i}`" />
    </div>
  </div>
</template>

<style scoped>
.points-toast {
  position: fixed;
  /* Anchored above the bottom nav instead of below the header - a top offset would need to clear a
     different amount of header content on every view (see redesign batch 1 visual review). */
  bottom: calc(var(--nav-height) + env(safe-area-inset-bottom) + var(--space-4));
  left: 50%;
  transform: translateX(-50%);
  z-index: 100;
  width: min(90vw, 360px);
}

@media (min-width: 900px) {
  .points-toast {
    /* SidebarNav replaces the bottom nav at this width, see tokens.css's --sidebar-width note. */
    bottom: var(--space-4);
  }
}

.points-toast__confetti {
  position: relative;
  height: 0;
  overflow: visible;
}

.points-toast__confetti-piece {
  position: absolute;
  top: 0;
  left: 50%;
  width: 6px;
  height: 10px;
  background: var(--color-accent-vivid);
  animation: points-toast-fall 900ms ease-in forwards;
}

.points-toast__confetti-piece:nth-child(odd) {
  background: var(--color-streak);
}

/* Spread the 10 pieces horizontally and stagger their fall - fixed per-index offsets, no JS math. */
.points-toast__confetti-piece--1 { left: 5%; animation-delay: 0ms; }
.points-toast__confetti-piece--2 { left: 15%; animation-delay: 60ms; }
.points-toast__confetti-piece--3 { left: 25%; animation-delay: 120ms; }
.points-toast__confetti-piece--4 { left: 38%; animation-delay: 40ms; }
.points-toast__confetti-piece--5 { left: 46%; animation-delay: 160ms; }
.points-toast__confetti-piece--6 { left: 54%; animation-delay: 20ms; }
.points-toast__confetti-piece--7 { left: 62%; animation-delay: 140ms; }
.points-toast__confetti-piece--8 { left: 75%; animation-delay: 80ms; }
.points-toast__confetti-piece--9 { left: 85%; animation-delay: 100ms; }
.points-toast__confetti-piece--10 { left: 95%; animation-delay: 30ms; }

@keyframes points-toast-fall {
  0% {
    transform: translateY(0) rotate(0deg);
    opacity: 1;
  }
  100% {
    transform: translateY(60px) rotate(220deg);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .points-toast__confetti {
    display: none;
  }
}
</style>
