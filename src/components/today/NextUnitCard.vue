<script setup>
import ExercisePose from "../ExercisePose.vue";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import KpiValue from "../KpiValue.vue";

// Spec §4.1 Punkt 4: das EINE dominante Element auf Heute. Alle Werte kommen fertig formatiert aus
// der View (prescribeSession().display + Lastempfehlung + letzte Leistung) - diese Komponente
// entscheidet nur über Hierarchie/Anordnung.
defineProps({
  exerciseName: { type: String, required: true },
  variationName: { type: String, default: null },
  exercise: { type: Object, required: true },
  sex: String,
  variation: Object,
  time: { type: String, default: null },
  durationMin: { type: Number, required: true },
  // Dominanter Wert: Last je Hantel ("20 kg") ODER bei Körpergewicht der Wdh-Bereich ("8–12").
  kpiValue: { type: String, required: true },
  kpiUnit: { type: String, default: null },
  setsText: { type: String, required: true },
  rirText: { type: String, required: true },
  lastText: { type: String, required: true },
  reasonsText: { type: String, default: null },
});
defineEmits(["start"]);
</script>

<template>
  <Card>
    <CardContent class="flex flex-col gap-4 p-5">
      <p class="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {{ $t("today.nextUnit.eyebrow") }}<template v-if="time"> · <span class="metric-value">{{ time }}</span></template>
        · {{ $t("today.nextUnit.duration", { minutes: durationMin }) }}
      </p>

      <div class="flex items-center gap-4">
        <ExercisePose :exercise="exercise" :variation="variation" :sex="sex" target thumbnail class="h-18 w-18 shrink-0 rounded-lg border bg-[#f4f6fb] p-1" />
        <div class="flex min-w-0 flex-col items-start gap-1">
          <h2 class="text-lg font-semibold leading-tight">{{ exerciseName }}</h2>
          <Badge v-if="variationName" variant="secondary" class="max-w-full truncate">{{ variationName }}</Badge>
        </div>
      </div>

      <div class="flex items-end justify-between gap-3">
        <div class="flex flex-col gap-1">
          <KpiValue :value="kpiValue" :unit="kpiUnit" />
          <p class="text-base">{{ setsText }}</p>
        </div>
        <Badge variant="outline" class="mb-1 shrink-0 text-sm metric-value">{{ rirText }}</Badge>
      </div>

      <div class="flex flex-col gap-1">
        <p class="text-sm text-muted-foreground">{{ lastText }}</p>
        <p v-if="reasonsText" class="text-xs text-muted-foreground">{{ reasonsText }}</p>
      </div>

      <Button type="button" size="lg" class="w-full" @click="$emit('start')">{{ $t("today.startTraining") }}</Button>
    </CardContent>
  </Card>
</template>
