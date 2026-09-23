<script setup>
import { ref, computed } from "vue";
import { interpretPullupBaseline } from "../../domain/baseline.js";
import { EXERCISES } from "../../data/exercises.js";
import AssessmentStepHeader from "../assessment/AssessmentStepHeader.vue";
import Stepper from "../Stepper.vue";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Info } from "@lucide/vue";

// README §14 / §19 Punkt 3: Klimmzug-Maximum (Obergriff, ohne Zusatzlast/Assistenz).
const props = defineProps({
  initial: { type: Object, default: null },
});
const emit = defineEmits(["next"]);

const exercise = EXERCISES.find((e) => e.id === "pull_up");

const reps = ref(props.initial?.repetitions ?? 0);
const submitted = ref(false);

const resultKey = computed(() => {
  const result = interpretPullupBaseline(reps.value);
  if (result === "ASSISTED_VARIANT") return "baseline.pullup.resultAssisted";
  if (result === "BODYWEIGHT_LOW_REPS") return "baseline.pullup.resultLowReps";
  if (result === "BODYWEIGHT") return "baseline.pullup.resultBodyweight";
  return "baseline.pullup.resultAdditionalLoad";
});

function next() {
  emit("next", { grip: "pronated", assistance: null, additional_load_kg: 0, repetitions: reps.value });
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <AssessmentStepHeader
      :title="$t('baseline.pullup.title')"
      :description="$t('baseline.pullup.instructions')"
      :exercise="exercise"
      variation-id="pronated"
    />

    <Stepper v-model="reps" :min="0" :max="100" :label="$t('baseline.pullup.reps')" />

    <Alert v-if="submitted" variant="info">
      <template #icon><Info /></template>
      <AlertDescription>{{ $t(resultKey) }}</AlertDescription>
    </Alert>

    <Button v-if="!submitted" type="button" size="lg" class="w-full" @click="submitted = true">
      {{ $t("baseline.calibration.evaluate") }}
    </Button>
    <Button v-else type="button" size="lg" class="w-full" @click="next">{{ $t("assessment.step.save") }}</Button>
  </div>
</template>
