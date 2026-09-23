<script setup>
import { computed, inject, onUnmounted, reactive, ref, watchEffect } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { useProfileStore } from "../stores/profile.js";
import { useEquipmentStore } from "../stores/equipment.js";
import { useSettingsStore } from "../stores/settings.js";
import { toLocalDateString } from "../domain/date.js";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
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
// (X) button - which just navigates to "/" - is left alone for step 1: there's nowhere to "close" to
// yet.
const STEPS = [
  { id: "goal", component: GoalStep },
  { id: "about", component: AboutYouStep },
  { id: "safety", component: SafetyCheckStep },
  { id: "equipment", component: EquipmentStep },
  { id: "rhythm", component: RhythmStep },
];

const router = useRouter();
const { t } = useI18n();
const { toast } = useToast();
const profileStore = useProfileStore();
const equipmentStore = useEquipmentStore();
const settingsStore = useSettingsStore();

const stepIndex = ref(0);
const currentStep = computed(() => STEPS[stepIndex.value]);
const isLastStep = computed(() => stepIndex.value === STEPS.length - 1);
const stepNumber = computed(() => stepIndex.value + 1);
const saving = ref(false);

const models = reactive({ goal: {}, about: {}, safety: {}, equipment: {}, rhythm: {} });
const valid = reactive({ goal: true, about: true, safety: false, equipment: true, rhythm: true });

function back() {
  if (stepIndex.value > 0) stepIndex.value -= 1;
}

// Review fix round 1: steps ≥ 2 used to render a SECOND back button in the page content, stacked
// underneath FlowLayout's own top bar (which still showed its default X). FlowLayout.vue now
// exposes `flowLayoutStepBack` (provide/inject) for exactly this - while this is non-null its bar
// shows a single ChevronLeft that calls `back()` instead of navigating away; step 1 leaves it null
// so the bar keeps showing its default close (X).
const flowLayoutStepBack = inject("flowLayoutStepBack", null);
watchEffect(() => {
  if (flowLayoutStepBack) flowLayoutStepBack.value = stepIndex.value > 0 ? back : null;
});
onUnmounted(() => {
  if (flowLayoutStepBack) flowLayoutStepBack.value = null;
});

// README §103/§6: age, sex, body weight, height, experience and goal all live on the profile record
// (unchanged fields, just gathered from 3 steps instead of 1); `notificationsEnabled` is a settings
// field that only travels alongside the rhythm step's v-model for UI convenience - it's split back
// out here before the profile save, exactly like the old finish({ notificationsEnabled }) parameter.
async function finish() {
  saving.value = true;
  try {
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
  } catch (error) {
    console.error("onboarding finish failed", error);
    toast({ title: t("common.saveError"), variant: "destructive" });
  } finally {
    saving.value = false;
  }
}

function advance() {
  if (!valid[currentStep.value.id] || saving.value) return;
  if (isLastStep.value) {
    finish();
  } else {
    stepIndex.value += 1;
  }
}
</script>

<template>
  <div class="flex flex-col gap-4 pb-24">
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
    <Button
      type="button"
      size="lg"
      class="w-full"
      :disabled="!valid[currentStep.id] || saving"
      @click="advance"
    >
      {{ isLastStep ? $t("onboarding.start") : $t("onboarding.next") }}
    </Button>
  </div>
</template>
