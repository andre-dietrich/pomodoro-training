<script setup>
import { ref } from "vue";
import AssessmentStepHeader from "../assessment/AssessmentStepHeader.vue";
import SetInputFields from "../SetInputFields.vue";
import { Button } from "@/components/ui/button";

// Benchmark (README §19/§35.6): ein schwerer Top-Satz je Hantelübung, 6-10 Wdh bei ~RIR 1.
// Vorbelegung: das im Entwurf gespeicherte Ergebnis, sonst die zuletzt geloggte Last je Hantel.
const props = defineProps({
  exercise: { type: Object, required: true },
  suggestedLoad: { type: Number, default: null },
  equipment: { type: Object, default: null },
  initial: { type: Object, default: null },
});
const emit = defineEmits(["next"]);

const load = ref(props.initial?.load_each_kg ?? props.suggestedLoad);
const reps = ref(props.initial?.reps ?? 8);
const rir = ref(props.initial?.rir ?? 1);

function next() {
  emit("next", {
    exercise_id: props.exercise.id,
    variation_id: props.exercise.variations[0].id,
    load_each_kg: load.value,
    reps: reps.value,
    rir: rir.value,
  });
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <AssessmentStepHeader
      :title="$t(`exercises.${exercise.id}.name`)"
      :description="$t('benchmark.topSetInstructions')"
      :exercise="exercise"
    />

    <SetInputFields
      v-model:load="load"
      v-model:reps="reps"
      v-model:rir="rir"
      :equipment="equipment"
      load-label-key="baseline.calibration.load"
      :target-rir="1"
      :target-reps="[6, 10]"
    />

    <Button type="button" size="lg" class="w-full" :disabled="load == null || rir == null" @click="next">
      {{ $t("assessment.step.save") }}
    </Button>
  </div>
</template>
