<script setup>
import { ref } from "vue";
import ExerciseSheet from "../training/ExerciseSheet.vue";
import { Button } from "@/components/ui/button";
import { BookOpen } from "@lucide/vue";

// Task 30 (Spec §4.7/§3.1 "ExerciseSteps → ExerciseSheet"): gemeinsamer Kopf der sieben
// Assessment-Schritte - Titel + optionale Anleitung darunter, die Ausführungsanleitung liegt wie im
// Training-Flow hinter dem "Ausführung"-Button im ExerciseSheet statt inline.
const props = defineProps({
  title: { type: String, required: true },
  description: { type: String, default: null },
  exercise: { type: Object, required: true },
  variationId: { type: String, default: null },
});

const sheetOpen = ref(false);
const variation = props.variationId ? props.exercise.variations.find((v) => v.id === props.variationId) ?? null : null;
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-start justify-between gap-3">
      <h1 class="text-xl font-semibold leading-tight">{{ title }}</h1>
      <Button type="button" variant="ghost" size="sm" class="shrink-0" @click="sheetOpen = true">
        <BookOpen class="h-4 w-4" aria-hidden="true" />
        {{ $t("training.execution") }}
      </Button>
    </div>
    <p v-if="description" class="text-base text-muted-foreground">{{ description }}</p>
    <ExerciseSheet v-model:open="sheetOpen" :exercise="exercise" :variation="variation" />
  </div>
</template>
