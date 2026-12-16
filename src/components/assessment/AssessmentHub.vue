<script setup>
import { computed } from "vue";
import PageHeader from "../PageHeader.vue";
import ExerciseTile from "./ExerciseTile.vue";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

// Task 30 (Spec §4.7): Hub statt linearem Stepper - Intro-Card (Start bzw. "Fortsetzen" bei
// vorhandenem Entwurf), sieben Kacheln in beliebiger Reihenfolge, "Fertig x von 7" und der sticky
// Abschluss-Button, der erst bei 7/7 aktiv wird. Reine Anzeige: alle Texte/Bilder kommen fertig aus
// AssessmentView.vue.
const props = defineProps({
  title: { type: String, required: true },
  introText: { type: String, required: true },
  startLabel: { type: String, required: true },
  finishLabel: { type: String, required: true },
  startedOnText: { type: String, default: null },
  // [{ key, name, exercise, sex, done, resultText }]
  tiles: { type: Array, required: true },
  saving: { type: Boolean, default: false },
});
defineEmits(["open", "start", "finish"]);

const doneCount = computed(() => props.tiles.filter((tile) => tile.done).length);
const complete = computed(() => doneCount.value === props.tiles.length);
const hasProgress = computed(() => doneCount.value > 0);
</script>

<template>
  <div class="flex flex-col gap-5 pb-24">
    <PageHeader :title="title" />

    <Card>
      <CardContent class="flex flex-col gap-3 p-5">
        <p class="text-base text-muted-foreground">{{ introText }}</p>
        <p v-if="startedOnText && hasProgress" class="text-sm text-muted-foreground">{{ startedOnText }}</p>
        <Button v-if="!complete" type="button" class="w-full" @click="$emit('start')">
          {{ hasProgress ? $t("assessment.hub.continue") : startLabel }}
        </Button>
      </CardContent>
    </Card>

    <div class="flex flex-col gap-2">
      <p class="metric-value text-sm font-medium">{{ $t("assessment.hub.progress", { done: doneCount, total: tiles.length }) }}</p>
      <Progress
        :model-value="(doneCount / tiles.length) * 100"
        :aria-label="$t('assessment.hub.progress', { done: doneCount, total: tiles.length })"
      />
      <p class="text-xs text-muted-foreground">{{ $t("assessment.hub.anyOrder") }}</p>
    </div>

    <ul class="flex flex-col gap-2">
      <li v-for="tile in tiles" :key="tile.key">
        <ExerciseTile
          :name="tile.name"
          :exercise="tile.exercise"
          :sex="tile.sex"
          :done="tile.done"
          :result-text="tile.resultText"
          @select="$emit('open', tile.key)"
        />
      </li>
    </ul>
  </div>

  <div class="fixed inset-x-0 bottom-0 z-10 border-t bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
    <Button type="button" size="lg" class="w-full" :disabled="!complete || saving" @click="$emit('finish')">
      {{ finishLabel }}
    </Button>
  </div>
</template>
