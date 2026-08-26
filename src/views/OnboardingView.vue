<script setup>
import { ref, computed } from "vue";
import { useRouter } from "vue-router";
import { useProfileStore } from "../stores/profile.js";
import { useEquipmentStore } from "../stores/equipment.js";
import ProfileStep from "../components/onboarding/ProfileStep.vue";
import SafetyCheckStep from "../components/onboarding/SafetyCheckStep.vue";
import EquipmentStep from "../components/onboarding/EquipmentStep.vue";
import StepIndicator from "../components/StepIndicator.vue";

const STEPS = ["profile", "safety", "equipment"];

const router = useRouter();
const profileStore = useProfileStore();
const equipmentStore = useEquipmentStore();

const step = ref("profile");
const stepIndex = computed(() => STEPS.indexOf(step.value) + 1);
const profile = ref({});
const safety = ref({});
const equipment = ref({});

async function finish() {
  await profileStore.save({ ...profile.value, safety: safety.value });
  await equipmentStore.save(equipment.value);
  router.push("/");
}
</script>

<template>
  <p class="welcome">{{ $t("onboarding.welcome") }}</p>
  <StepIndicator :current="stepIndex" :total="STEPS.length" />

  <ProfileStep
    v-if="step === 'profile'"
    v-model="profile"
    @next="step = 'safety'"
  />
  <SafetyCheckStep
    v-else-if="step === 'safety'"
    v-model="safety"
    @next="step = 'equipment'"
  />
  <EquipmentStep
    v-else
    v-model="equipment"
    @finish="finish"
  />
</template>

<style scoped>
.welcome {
  color: var(--color-text-muted);
  margin-bottom: var(--space-4);
}
</style>
