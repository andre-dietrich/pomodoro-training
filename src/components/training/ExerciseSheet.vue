<script setup>
import { computed, onMounted } from "vue";
import { getHeroImageUrl } from "../../assets/exerciseImages.js";
import { useProfileStore } from "../../stores/profile.js";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { TriangleAlert } from "@lucide/vue";

// Spec §3.1 ("ExerciseSteps → ExerciseSheet mit Accordion") / design-proposal #10: the execution
// guide for the Training flow, behind the "Ausführung" button in the top bar. TrainingView opens it
// once automatically on the first exposure of a variation, afterwards only on demand. Same i18n data
// as the former ExerciseSteps.vue (also opened from the assessment steps): exercises.<id>.startPosition plus the
// active variation's steps/commonErrors instructionKeys.
const props = defineProps({
  open: { type: Boolean, default: false },
  exercise: { type: Object, required: true },
  // §31/§63: the active difficulty rung for bodyweight-ladder exercises, variations[0] otherwise.
  variation: { type: Object, default: null },
});
defineEmits(["update:open"]);

const profileStore = useProfileStore();
onMounted(() => {
  if (!profileStore.data) profileStore.load();
});

const activeVariation = computed(() => props.variation ?? props.exercise.variations[0]);
const heroImageUrl = computed(() =>
  getHeroImageUrl(activeVariation.value.heroImage, profileStore.data?.sex_for_reference_data),
);
</script>

<template>
  <Sheet :open="open" @update:open="$emit('update:open', $event)">
    <SheetContent side="bottom">
      <SheetHeader class="text-left">
        <SheetTitle>{{ $t(`exercises.${exercise.id}.name`) }}</SheetTitle>
        <SheetDescription v-if="activeVariation.nameKey">
          {{ $t(activeVariation.nameKey) }}
          <template v-if="activeVariation.notes"> · {{ $t(activeVariation.notes) }}</template>
        </SheetDescription>
        <SheetDescription v-else class="sr-only">{{ $t("exerciseSteps.summary") }}</SheetDescription>
      </SheetHeader>

      <img
        v-if="heroImageUrl"
        :src="heroImageUrl"
        :alt="$t(`exercises.${exercise.id}.name`)"
        class="mx-auto block h-auto w-full max-w-80 rounded-lg border bg-muted"
        width="320"
        height="240"
      />

      <Accordion type="multiple" :default-value="['execution']">
        <AccordionItem value="start">
          <AccordionTrigger>{{ $t("exerciseSteps.startPosition") }}</AccordionTrigger>
          <AccordionContent>
            <p class="text-sm text-muted-foreground">{{ $t(`exercises.${exercise.id}.startPosition`) }}</p>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="execution">
          <AccordionTrigger>{{ $t("exerciseSteps.execution") }}</AccordionTrigger>
          <AccordionContent>
            <ol class="flex list-decimal flex-col gap-1 pl-6 text-sm">
              <li v-for="step in activeVariation.steps" :key="step.order">{{ $t(step.instructionKey) }}</li>
            </ol>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="errors">
          <AccordionTrigger>
            <span class="flex items-center gap-2 text-[var(--color-warning)]">
              <TriangleAlert class="h-4 w-4" aria-hidden="true" />
              {{ $t("exerciseSteps.commonErrors") }}
            </span>
          </AccordionTrigger>
          <AccordionContent>
            <ol class="flex list-decimal flex-col gap-1 pl-6 text-sm">
              <li v-for="error in activeVariation.commonErrors" :key="error.order">{{ $t(error.instructionKey) }}</li>
            </ol>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </SheetContent>
  </Sheet>
</template>
