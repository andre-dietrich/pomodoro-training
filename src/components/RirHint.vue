<script setup>
const SCALE = [0, 1, 2, 3, 4, 5];

const props = defineProps({
  // Currently selected RIR value, so the matching segment can be highlighted.
  // Not required — components that only want the legend (no live input) omit it.
  value: { type: Number, default: null },
});

// 5 (easy) -> green, 0 (at the limit) -> orange. Deliberately stops at hue 30 (orange),
// never reaching the red hues (~0-10) that --color-danger*/Alert critical use for actual
// pain/medical warnings (§16: RIR 0 is a normal, sometimes intended endpoint, not a hazard —
// see also §47 benchmark, which targets RIR≈1 on purpose).
function color(v) {
  return `hsl(${30 + v * 18}, 70%, 42%)`;
}
</script>

<template>
  <div class="rir-hint">
    <div class="rir-hint__scale" role="img" :aria-label="$t('rirHint.explanation')">
      <span
        v-for="v in SCALE"
        :key="v"
        class="rir-hint__segment"
        :class="{ 'rir-hint__segment--active': v === props.value }"
        :style="{ background: color(v) }"
        :title="`${v} — ${$t(`rirHint.scale.${v}`)}`"
      >
        {{ v }}
      </span>
    </div>

    <details class="rir-hint__details">
      <summary>{{ $t("rirHint.summary") }}</summary>
      <p>{{ $t("rirHint.explanation") }}</p>
      <ul>
        <li v-for="v in SCALE" :key="v">
          <strong>{{ v }}</strong> — {{ $t(`rirHint.scale.${v}`) }}
        </li>
      </ul>
    </details>
  </div>
</template>

<style scoped>
.rir-hint {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.rir-hint__scale {
  display: flex;
  gap: 2px;
}

/* Dense by default (see RecoveryCheckIn's --compact pills for the same pattern) — this
   sits inline next to the RIR stepper, not as its own card, so it stays as short as possible. */
.rir-hint__segment {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 16px;
  border-radius: 3px;
  color: #fff;
  font-size: 0.65rem;
  font-weight: 600;
  opacity: 0.55;
}

.rir-hint__segment--active {
  opacity: 1;
  outline: 2px solid var(--color-text);
  outline-offset: -2px;
}

.rir-hint__details {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

summary {
  cursor: pointer;
  color: var(--color-accent);
}

ul {
  margin: var(--space-2) 0 0;
  padding-left: var(--space-4);
}
</style>
