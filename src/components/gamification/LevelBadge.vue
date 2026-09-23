<script setup>
// Mockup-Brief 2026-08-28, "Batch 3: Umsetzungsplan" Punkt 4: Hexagon-Level-Badge (Seite 10 Profil)
// per reinem CSS clip-path, kein SVG-Import. Levelzahl in --color-accent-Füllung/-Kontrastfarbe,
// XP-Fortschrittsbalken darunter (--color-accent-vivid auf --color-border-Track, --radius-pill).
// Task 27: `size` (px, Standard 64 - unverändert für bestehende Aufrufer) + `showTrack` (Standard
// true) hinzugefügt, damit MoreView (§4.5) das Badge kompakt (40 px, ohne eigenen Balken) als reines
// Icon links in der Level-Zeile nutzen kann - die Zeile zeigt den Fortschritt stattdessen über die
// eine kanonische `ui/progress`-Instanz (§3.4) daneben an.
const props = defineProps({
  level: { type: Number, required: true },
  xpIntoLevel: { type: Number, required: true },
  xpForNextLevel: { type: Number, required: true },
  size: { type: Number, default: 64 },
  showTrack: { type: Boolean, default: true },
});
</script>

<template>
  <div class="level-badge">
    <div
      class="level-badge__hexagon"
      :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${size * 0.34}px` }"
    >
      <span class="level-badge__number">{{ level }}</span>
    </div>
    <div
      v-if="showTrack"
      class="level-badge__progress-track"
      role="progressbar"
      :aria-valuenow="xpIntoLevel"
      :aria-valuemin="0"
      :aria-valuemax="xpForNextLevel"
    >
      <div
        class="level-badge__progress-fill"
        :style="{ width: `${Math.min(100, (xpIntoLevel / xpForNextLevel) * 100)}%` }"
      />
    </div>
  </div>
</template>

<style scoped>
.level-badge {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
}

.level-badge__hexagon {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-accent);
  clip-path: polygon(25% 6.7%, 75% 6.7%, 100% 50%, 75% 93.3%, 25% 93.3%, 0% 50%);
}

.level-badge__number {
  color: var(--color-accent-contrast);
  font-size: var(--font-size-xl);
  font-weight: var(--font-weight-bold);
}

.level-badge__progress-track {
  width: 100%;
  max-width: 160px;
  height: 6px;
  border-radius: var(--radius-pill);
  background: var(--color-border);
  overflow: hidden;
}

.level-badge__progress-fill {
  height: 100%;
  border-radius: var(--radius-pill);
  background: var(--color-accent-vivid);
}
</style>
