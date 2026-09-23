<script setup>
import { ref, computed } from "vue";
import { interpretPushupBaseline } from "../../domain/baseline.js";
import { EXERCISES } from "../../data/exercises.js";
import AssessmentStepHeader from "../assessment/AssessmentStepHeader.vue";
import Stepper from "../Stepper.vue";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Info } from "@lucide/vue";

// README §13 / §19 Punkt 2: Liegestütz-Maximum (Standardvariante bis zum technischen Versagen).
// `initial` = bereits im Entwurf gespeichertes Ergebnis, wenn die Kachel erneut geöffnet wird.
const props = defineProps({
  initial: { type: Object, default: null },
});
const emit = defineEmits(["next"]);

const exercise = EXERCISES.find((e) => e.id === "push_up");

const reps = ref(props.initial?.repetitions ?? 0);
const submitted = ref(false);

const resultKey = computed(() => {
  const result = interpretPushupBaseline(reps.value);
  if (result === "EASIER_VARIANT") return "baseline.pushup.resultEasier";
  if (result === "SUITABLE") return "baseline.pushup.resultSuitable";
  return "baseline.pushup.resultHarder";
});

function next() {
  emit("next", { variant: "standard", repetitions: reps.value, technical_failure: true });
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <AssessmentStepHeader
      :title="$t('baseline.pushup.title')"
      :description="$t('baseline.pushup.instructions')"
      :exercise="exercise"
      variation-id="standard"
    />

    <Stepper v-model="reps" :min="0" :max="200" :label="$t('baseline.pushup.reps')" />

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
