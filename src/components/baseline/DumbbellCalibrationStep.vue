<script setup>
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { formatKg } from "../../lib/format.js";
import { evaluateCalibrationAttempt, nextCalibrationLoad } from "../../domain/baseline.js";
import { CALIBRATION_REST_SECONDS } from "../../domain/assessment.js";
import AssessmentStepHeader from "../assessment/AssessmentStepHeader.vue";
import SetInputFields from "../SetInputFields.vue";
import RestTimer from "../training/RestTimer.vue";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CircleCheck, Info, TriangleAlert } from "@lucide/vue";

// README §17.1 Startgewichtssuche: Probesatz mit Ziel 8 Wdh -> evaluateCalibrationAttempt entscheidet
// ACCEPT / REDUCE / INCREASE; bei einer Anpassung folgt die nächste Last (auf Hantelschritte
// gerundet) nach mindestens 3 Minuten Pause (RestTimer, kein Timer bei ACCEPT).
const TARGET_REPS = 8;

const props = defineProps({
  exercise: { type: Object, required: true },
  equipment: { type: Object, required: true },
  initial: { type: Object, default: null },
});
const emit = defineEmits(["next"]);

const { locale } = useI18n();

const candidateLoad = ref(props.initial?.load_each_kg ?? null);
const reps = ref(TARGET_REPS);
const rir = ref(null);
const feedback = ref(null);
const accepted = ref(false);
const resting = ref(false);

function evaluate() {
  const attempt = evaluateCalibrationAttempt({ reps: reps.value, rir: rir.value });

  if (attempt.action === "ACCEPT") {
    accepted.value = true;
    feedback.value = null;
    return;
  }

  const next = nextCalibrationLoad(candidateLoad.value, attempt, props.equipment);
  feedback.value = {
    action: attempt.action,
    key: attempt.action === "REDUCE" ? "baseline.calibration.reduce" : "baseline.calibration.increase",
    params: { min: attempt.percentRange[0], max: attempt.percentRange[1], next: formatKg(next, locale.value) },
  };
  candidateLoad.value = next;
  reps.value = TARGET_REPS;
  rir.value = null;
  resting.value = true;
}

function accept() {
  emit("next", {
    exercise_id: props.exercise.id,
    variation_id: props.exercise.variations[0].id,
    load_each_kg: candidateLoad.value,
    reps: reps.value,
    rir: rir.value,
  });
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <AssessmentStepHeader :title="$t(`exercises.${exercise.id}.name`)" :exercise="exercise" />

    <Alert v-if="feedback" :variant="feedback.action === 'REDUCE' ? 'warning' : 'info'">
      <template #icon>
        <TriangleAlert v-if="feedback.action === 'REDUCE'" />
        <Info v-else />
      </template>
      <AlertDescription>{{ $t(feedback.key, feedback.params) }}</AlertDescription>
    </Alert>

    <template v-if="resting">
      <p class="text-center text-sm text-muted-foreground">{{ $t("baseline.calibration.restLabel") }}</p>
      <RestTimer :seconds="CALIBRATION_REST_SECONDS" @done="resting = false" />
    </template>

    <template v-else-if="accepted">
      <Alert variant="success">
        <template #icon><CircleCheck /></template>
        <AlertDescription>{{ $t("baseline.calibration.accepted") }}</AlertDescription>
      </Alert>
      <Button type="button" size="lg" class="w-full" @click="accept">{{ $t("baseline.calibration.accept") }}</Button>
    </template>

    <template v-else>
      <Alert v-if="!feedback" variant="info">
        <template #icon><Info /></template>
        <AlertDescription>{{ $t("baseline.calibration.estimateHint") }}</AlertDescription>
      </Alert>

      <SetInputFields
        v-model:load="candidateLoad"
        v-model:reps="reps"
        v-model:rir="rir"
        :equipment="equipment"
        load-label-key="baseline.calibration.load"
        :target-rir="2"
        :target-reps="[TARGET_REPS, TARGET_REPS]"
      />

      <Button type="button" size="lg" class="w-full" :disabled="candidateLoad == null || rir == null" @click="evaluate">
        {{ $t("baseline.calibration.evaluate") }}
      </Button>
    </template>
  </div>
</template>
