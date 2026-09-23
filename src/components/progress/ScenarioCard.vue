<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { Circle, CircleDot } from "@lucide/vue";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { milestoneLabel, milestoneMetricKey, formatWeekRange } from "@/lib/goalFormat.js";

// Spec Phase 4 §4.3 "Wenn du so weitermachst" + README §107 Szenario: bis zu 3 Meilensteine
// (gewählte Kennzahl zuerst, dann die übrigen), IMMER als Wochenbereich, dazu die 4-Wochen-Bereiche
// der gewählten Kennzahl - ausschließlich lower–upper, nie ein Einzelwert (§107: "kein Einzelwert
// jenseits Woche 12"). Der Disclaimer ist Pflicht (§51/§107). Bei SUPPRESSED nur eine gedämpfte
// Zeile mit dem Grund. `scenario = null` rendert nichts - ForecastTab übergibt null, solange noch
// gar keine Kennzahl eine Prognose hat (siehe Szenario-Gate `anyForecast` dort).
const MAX_ROWS = 3;

const props = defineProps({
  scenario: { type: Object, default: null },
  metricKey: { type: String, default: null },
  goalsById: { type: Object, default: () => ({}) },
  // (lower, upper) => "77,1–78,0 kg" - Einheit/Rundung hängen an der Kennzahl, daher vom Aufrufer.
  formatRange: { type: Function, required: true },
});

const { t, locale } = useI18n();

const rows = computed(() => {
  const milestones = props.scenario?.milestones ?? [];
  const tagged = milestones.map((m, index) => ({
    milestone: m,
    index,
    matches: milestoneMetricKey(m, props.goalsById) === props.metricKey,
  }));
  // Stabile Sortierung: passende zuerst, innerhalb jeweils die Domain-Reihenfolge (früheste zuerst).
  tagged.sort((a, b) => Number(b.matches) - Number(a.matches) || a.index - b.index);
  return tagged.slice(0, MAX_ROWS).map(({ milestone, index }) => ({
    key: `${milestone.labelKey}-${index}`,
    isGoal: milestone.kind === "goal",
    week: formatWeekRange(milestone.weekRange, t),
    label: milestoneLabel(milestone, { t, locale: locale.value, goalsById: props.goalsById }),
  }));
});

const buckets = computed(() => {
  if (!props.metricKey) return [];
  return (props.scenario?.buckets ?? [])
    .filter((b) => b.byKey?.[props.metricKey])
    .map((b) => ({
      week: b.weeksAhead,
      label: t("scenario.week", { week: b.weeksAhead }),
      range: props.formatRange(b.byKey[props.metricKey].lower, b.byKey[props.metricKey].upper),
    }));
});
</script>

<template>
  <Card v-if="scenario?.status === 'OK'">
    <CardContent class="flex flex-col gap-3 p-4">
      <h2 class="text-sm font-semibold text-muted-foreground">{{ $t("scenario.title") }}</h2>

      <ul v-if="rows.length > 0" class="flex flex-col gap-2">
        <li v-for="row in rows" :key="row.key" class="flex items-start gap-2">
          <component
            :is="row.isGoal ? CircleDot : Circle"
            :class="['mt-0.5 h-4 w-4 shrink-0', row.isGoal ? 'text-[var(--color-gold)]' : 'text-muted-foreground']"
            aria-hidden="true"
          />
          <div class="flex min-w-0 flex-1 flex-col">
            <span class="text-xs font-medium text-muted-foreground tabular-nums">{{ row.week }}</span>
            <span class="text-sm">{{ row.label }}</span>
          </div>
          <Badge v-if="row.isGoal" variant="gold" class="shrink-0">{{ $t("scenario.goalBadge") }}</Badge>
        </li>
      </ul>
      <p v-else class="text-sm text-muted-foreground">{{ $t("scenario.noMilestones") }}</p>

      <div v-if="buckets.length > 0" class="flex flex-col gap-1">
        <span class="metric-label">{{ $t("scenario.rangesLabel") }}</span>
        <dl class="grid grid-cols-3 gap-x-3 gap-y-1.5">
          <div v-for="b in buckets" :key="b.week" class="flex flex-col">
            <dt class="text-xs text-muted-foreground">{{ b.label }}</dt>
            <dd class="text-sm tabular-nums">{{ b.range }}</dd>
          </div>
        </dl>
      </div>

      <p class="text-xs text-muted-foreground">{{ $t("scenario.disclaimer") }}</p>
    </CardContent>
  </Card>
  <p v-else-if="scenario?.status === 'SUPPRESSED'" class="text-sm text-muted-foreground">
    {{ $t(`scenario.suppressed.${scenario.reason}`) }}
  </p>
</template>
