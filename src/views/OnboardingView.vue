<script setup>
import { computed, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { ChevronLeft } from "@lucide/vue";
import { useProfileStore } from "../stores/profile.js";
import { useEquipmentStore } from "../stores/equipment.js";
import { useSettingsStore } from "../stores/settings.js";
import { toLocalDateString } from "../domain/date.js";
import { Button } from "@/components/ui/button";
import GoalStep from "../components/onboarding/GoalStep.vue";
import AboutYouStep from "../components/onboarding/AboutYouStep.vue";
import SafetyCheckStep from "../components/onboarding/SafetyCheckStep.vue";
import EquipmentStep from "../components/onboarding/EquipmentStep.vue";
import RhythmStep from "../components/onboarding/RhythmStep.vue";
import StepIndicator from "../components/StepIndicator.vue";

// Spec Phase 4 §4.6: 5 full-screen steps sharing one FlowLayout route. Unlike the old 3-step flow,
// no step renders its own submit button anymore (only EquipmentStep still does, but only when reused
// standalone via `embedded` - see that component) - a single sticky "Weiter"/"Los geht's" button
// here drives all 5 transitions, gated by each step's own `update:valid` report. The router guard
// (Task 20) already redirects an incomplete profile back to /onboarding, so FlowLayout's own close
// (X) button - which just navigates to "/" - is left alone: there's nowhere to "close" to yet.
const STEPS = [
  { id: "goal", component: GoalStep },
  { id: "about", component: AboutYouStep },
  { id: "safety", component: SafetyCheckStep },
  { id: "equipment", component: EquipmentStep },
  { id: "rhythm", component: RhythmStep },
];

const router = useRouter();
const profileStore = useProfileStore();
const equipmentStore = useEquipmentStore();
const settingsStore = useSettingsStore();

const stepIndex = ref(0);
const currentStep = computed(() => STEPS[stepIndex.value]);
const isLastStep = computed(() => stepIndex.value === STEPS.length - 1);
const stepNumber = computed(() => stepIndex.value + 1);

const models = reactive({ goal: {}, about: {}, safety: {}, equipment: {}, rhythm: {} });
const valid = reactive({ goal: true, about: true, safety: false, equipment: true, rhythm: true });

function back() {
  if (stepIndex.value > 0) stepIndex.value -= 1;
}

// README §103/§6: age, sex, body weight, height, experience and goal all live on the profile record
// (unchanged fields, just gathered from 3 steps instead of 1); `notificationsEnabled` is a settings
// field that only travels alongside the rhythm step's v-model for UI convenience - it's split back
// out here before the profile save, exactly like the old finish({ notificationsEnabled }) parameter.
async function finish() {
  const { notificationsEnabled, ...rhythm } = models.rhythm;
  await profileStore.save({
    ...models.goal,
    ...models.about,
    ...rhythm,
    safety: models.safety,
    age_recorded_at: toLocalDateString(new Date()),
  });
  await equipmentStore.save(models.equipment);
  await settingsStore.save({ ...settingsStore.data, notificationsEnabled });
  router.push("/");
}

function advance() {
  if (!valid[currentStep.value.id]) return;
  if (isLastStep.value) {
    finish();
  } else {
    stepIndex.value += 1;
  }
}
</script>

<template>
  <div class="flex flex-col gap-4 pb-24">
    <Button
      v-if="stepIndex > 0"
      type="button"
      variant="ghost"
      size="icon"
      class="-ml-2"
      :aria-label="$t('onboarding.back')"
      @click="back"
    >
      <ChevronLeft class="h-5 w-5" aria-hidden="true" />
    </Button>

    <StepIndicator
      :current="stepNumber"
      :total="STEPS.length"
      :label="$t('onboarding.step', { n: stepNumber, total: STEPS.length })"
    />

    <component
      :is="currentStep.component"
      v-model="models[currentStep.id]"
      @update:valid="valid[currentStep.id] = $event"
    />
  </div>

  <div class="fixed inset-x-0 bottom-0 z-10 border-t bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
    <Button type="button" size="lg" class="w-full" :disabled="!valid[currentStep.id]" @click="advance">
      {{ isLastStep ? $t("onboarding.start") : $t("onboarding.next") }}
    </Button>
  </div>
</template>
