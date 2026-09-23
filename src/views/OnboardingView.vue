<script setup>
import { ref, computed } from "vue";
import { useRouter } from "vue-router";
import { useProfileStore } from "../stores/profile.js";
import { useEquipmentStore } from "../stores/equipment.js";
import { useSettingsStore } from "../stores/settings.js";
import { toLocalDateString } from "../domain/date.js";
import ProfileStep from "../components/onboarding/ProfileStep.vue";
import SafetyCheckStep from "../components/onboarding/SafetyCheckStep.vue";
import EquipmentStep from "../components/onboarding/EquipmentStep.vue";
import StepIndicator from "../components/StepIndicator.vue";

const STEPS = ["profile", "safety", "equipment"];

const router = useRouter();
const profileStore = useProfileStore();
const equipmentStore = useEquipmentStore();
const settingsStore = useSettingsStore();

const step = ref("profile");
const stepIndex = computed(() => STEPS.indexOf(step.value) + 1);
const profile = ref({});
const safety = ref({});
const equipment = ref({});

// Mockup-Brief 2026-08-28, Batch 12 Punkt 3: ein Toggle ("Erinnerungen aktivieren") aus
// EquipmentStep.vue, verdrahtet auf den bestehenden notificationsEnabled-Boolean im Settings-Store
// - Store-Aufruf bleibt in der View (gleiches Muster wie profileStore/equipmentStore hier).
async function finish({ notificationsEnabled }) {
  await profileStore.save({
    ...profile.value,
    safety: safety.value,
    age_recorded_at: toLocalDateString(new Date()),
  });
  await equipmentStore.save(equipment.value);
  await settingsStore.save({ ...settingsStore.data, notificationsEnabled });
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
