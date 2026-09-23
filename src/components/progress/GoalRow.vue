<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { ChevronRight } from "@lucide/vue";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { formatDate } from "@/lib/format.js";
import { goalTitle, formatGoalRate, dateFromStr } from "@/lib/goalFormat.js";

// Spec Phase 4 §4.3 "Ziele": eine Zeile je offenem (oder kürzlich erreichtem) Ziel - Titel,
// Status-Badge (README §106 Status, Wörter aus Spec §4.8), Fortschrittsbalken, voraussichtliches
// Datum bzw. der Grund, warum es keins gibt, und nötige vs. aktuelle Wochenrate. Tippen öffnet das
// GoalSheet im Bearbeiten-Modus (emit "select").
const props = defineProps({
  // GoalStatus: { goal, status, progressPercent, projectedDate, reason?, requiredRatePerWeek,
  // currentRatePerWeek } (projections.goals) bzw. ein synthetischer ACHIEVED-Eintrag.
  entry: { type: Object, required: true },
});
defineEmits(["select"]);

const { t, locale } = useI18n();

const BADGE_VARIANT = {
  ACHIEVED: "gold",
  AHEAD: "success",
  ON_TRACK: "success",
  BEHIND: "danger",
  UNKNOWN: "outline",
};

const title = computed(() => goalTitle(props.entry.goal, t, locale.value));
const badgeVariant = computed(() => BADGE_VARIANT[props.entry.status] ?? "outline");

function mediumDate(dateStr) {
  return formatDate(dateFromStr(dateStr), locale.value, { style: "medium" });
}

const detail = computed(() => {
  const { status, goal, projectedDate, reason } = props.entry;
  if (status === "ACHIEVED") {
    const at = goal.achieved_at ? new Date(goal.achieved_at) : null;
    return at ? t("goals.achievedOn", { date: formatDate(at, locale.value, { style: "medium" }) }) : null;
  }
  if (reason === "LATE" && projectedDate) return t("goals.reason.LATE", { date: mediumDate(projectedDate) });
  if (projectedDate) return t("goals.projected", { date: mediumDate(projectedDate) });
  if (reason) return t(`goals.reason.${reason}`);
  return null;
});

const rateLine = computed(() => {
  if (props.entry.status === "ACHIEVED") return null;
  const type = props.entry.goal.type;
  const required = formatGoalRate(type, props.entry.requiredRatePerWeek, t, locale.value);
  const current = formatGoalRate(type, props.entry.currentRatePerWeek, t, locale.value);
  const parts = [];
  if (required) parts.push(t("goals.rateRequired", { rate: required }));
  if (current) parts.push(t("goals.rateCurrent", { rate: current }));
  return parts.length > 0 ? parts.join(" · ") : null;
});
</script>

<template>
  <button
    type="button"
    class="flex w-full flex-col gap-2 rounded-lg py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    @click="$emit('select', entry)"
  >
    <div class="flex items-center gap-2">
      <span class="min-w-0 flex-1 text-base font-medium">{{ title }}</span>
      <Badge :variant="badgeVariant" class="shrink-0">{{ $t(`goals.status.${entry.status}`) }}</Badge>
      <ChevronRight class="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </div>
    <Progress :model-value="Math.round(entry.progressPercent ?? 0)" :aria-label="title" />
    <div class="flex flex-col gap-0.5 text-sm">
      <span v-if="detail">{{ detail }}</span>
      <span v-if="rateLine" class="text-xs text-muted-foreground tabular-nums">{{ rateLine }}</span>
    </div>
  </button>
</template>
