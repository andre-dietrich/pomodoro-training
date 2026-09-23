<script setup>
import { computed, reactive, ref, watch } from "vue";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { TriangleAlert } from "@lucide/vue";

// Spec Phase 4 §4.6 step 5 "Rhythmus & Erinnerungen", the final step: days/week and sessions/day as
// ToggleGroups (README §24: 6 micro-sessions/day is the default) plus the notifications toggle that
// used to live on the old EquipmentStep - moved here since it's a settings concern, not equipment,
// and this is the natural "you're set up, want reminders?" moment. Permission-request flow is the
// same as MoreView.vue#toggleNotifications/EquipmentStep's former copy of it.
// This is the one step whose v-model payload includes a field (`notificationsEnabled`) that isn't
// part of the profile record - OnboardingView.vue's finish() pulls it back out before saving profile
// vs. settings, exactly like the old finish({ notificationsEnabled }) parameter used to work.
const DAYS_OPTIONS = [2, 3, 4, 5, 6, 7];
const SESSIONS_OPTIONS = [1, 2, 3, 4, 5, 6];

const props = defineProps({ modelValue: { type: Object, required: true } });
const emit = defineEmits(["update:modelValue", "update:valid"]);

const form = reactive({
  available_days_per_week: 4,
  preferred_micro_sessions_per_day: 6,
  notificationsEnabled: false,
  ...props.modelValue,
});

const notificationPermission = ref(typeof Notification === "undefined" ? "unsupported" : Notification.permission);

async function toggleNotifications(enabled) {
  if (enabled && notificationPermission.value !== "granted") {
    notificationPermission.value = await Notification.requestPermission();
    if (notificationPermission.value !== "granted") return;
  }
  form.notificationsEnabled = enabled;
}

watch(form, () => emit("update:modelValue", { ...form }), { immediate: true, deep: true });

const valid = computed(() => !!form.available_days_per_week && !!form.preferred_micro_sessions_per_day);
watch(valid, (v) => emit("update:valid", v), { immediate: true });
</script>

<template>
  <div class="flex flex-col gap-6">
    <h1>{{ $t("onboarding.steps.rhythm.title") }}</h1>

    <div class="flex flex-col gap-2">
      <span class="metric-label">{{ $t("onboarding.steps.rhythm.daysPerWeek") }}</span>
      <ToggleGroup
        type="single"
        variant="chip"
        class="flex-wrap justify-start"
        :model-value="String(form.available_days_per_week)"
        :aria-label="$t('onboarding.steps.rhythm.daysPerWeek')"
        @update:model-value="(v) => v && (form.available_days_per_week = Number(v))"
      >
        <ToggleGroupItem v-for="n in DAYS_OPTIONS" :key="n" :value="String(n)">{{ n }}</ToggleGroupItem>
      </ToggleGroup>
    </div>

    <div class="flex flex-col gap-2">
      <span class="metric-label">{{ $t("onboarding.steps.rhythm.sessionsPerDay") }}</span>
      <ToggleGroup
        type="single"
        variant="chip"
        class="flex-wrap justify-start"
        :model-value="String(form.preferred_micro_sessions_per_day)"
        :aria-label="$t('onboarding.steps.rhythm.sessionsPerDay')"
        @update:model-value="(v) => v && (form.preferred_micro_sessions_per_day = Number(v))"
      >
        <ToggleGroupItem v-for="n in SESSIONS_OPTIONS" :key="n" :value="String(n)">{{ n }}</ToggleGroupItem>
      </ToggleGroup>
    </div>

    <template v-if="notificationPermission !== 'unsupported'">
      <div class="flex min-h-11 items-center justify-between gap-3">
        <span class="text-sm">{{ $t("onboarding.steps.rhythm.notificationsEnabled") }}</span>
        <Switch
          :model-value="form.notificationsEnabled"
          :aria-label="$t('onboarding.steps.rhythm.notificationsEnabled')"
          @update:model-value="toggleNotifications"
        />
      </div>
      <Alert v-if="notificationPermission === 'denied'" variant="warning">
        <template #icon><TriangleAlert /></template>
        <AlertDescription>{{ $t("more.settings.notificationsDenied") }}</AlertDescription>
      </Alert>
    </template>
    <p v-else class="text-sm text-muted-foreground">{{ $t("more.settings.notificationsUnsupported") }}</p>
  </div>
</template>
