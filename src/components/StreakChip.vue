<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { Flame, Pause } from "@lucide/vue";
import { cn } from "@/lib/utils";

// App-Composite (§3.4): neue Streak-Anzeige (lucide statt handgerolltem Flammen-/Pause-SVG) -
// ersetzt gamification/StreakBadge.vue's Markup fachlich, wird aber erst in Task 22 an den
// bestehenden Call-Sites eingesetzt (siehe Task-19-Auftrag). `state` ersetzt StreakBadge's zwei
// getrennte Boolean-Props (deloadActive/paused) durch einen einzigen, eindeutigen Zustand.
const props = defineProps({
  days: { type: Number, required: true },
  state: { type: String, default: "active" }, // "active" | "deload" | "paused"
});

const { t } = useI18n();

const text = computed(() => {
  if (props.state === "paused") return t("today.streak.paused");
  if (props.state === "deload") return t("today.streak.deload");
  return t("today.streak.days", { count: props.days });
});
</script>

<template>
  <div
    :class="
      cn(
        'inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm font-medium',
        state === 'active'
          ? 'border-[var(--color-streak-border)] bg-[var(--color-streak-bg)] text-[var(--color-streak)] shadow-[0_0_10px_color-mix(in_srgb,var(--color-streak)_30%,transparent)]'
          : 'border-border text-muted-foreground',
      )
    "
  >
    <Pause v-if="state === 'paused'" class="h-4 w-4 shrink-0" aria-hidden="true" />
    <Flame v-else class="h-4 w-4 shrink-0" aria-hidden="true" />
    <span class="metric-value">{{ text }}</span>
  </div>
</template>
