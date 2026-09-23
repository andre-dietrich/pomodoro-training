<script setup>
import { computed, reactive, watch } from "vue";
import { SAFETY_CHECK_QUESTIONS, evaluateSafetyCheck } from "../../domain/safetyCheck.js";
import { Card } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { OctagonAlert } from "@lucide/vue";

// Spec Phase 4 §4.6 step 3 "Sicherheitscheck": each question is now a Card row with a Ja/Nein
// ToggleGroup instead of native radios. `evaluateSafetyCheck` (unchanged, README §5) still requires
// an explicit answer per question - no default value, matching the original "no default" rule so a
// user can't silently roll past a real contraindication. OnboardingView.vue's sticky "Weiter" only
// becomes enabled once `update:valid` (= all questions answered) is true.
const props = defineProps({ modelValue: { type: Object, required: true } });
const emit = defineEmits(["update:modelValue", "update:valid"]);

const answers = reactive({ ...props.modelValue });
const allAnswered = computed(() => SAFETY_CHECK_QUESTIONS.every((q) => answers[q.id] !== undefined));
const status = computed(() => (allAnswered.value ? evaluateSafetyCheck(answers) : null));

watch(
  [answers, status],
  () => emit("update:modelValue", { ...answers, status: status.value }),
  { immediate: true, deep: true },
);
watch(allAnswered, (v) => emit("update:valid", v), { immediate: true });
</script>

<template>
  <div class="flex flex-col gap-4">
    <h1>{{ $t("onboarding.steps.safety.title") }}</h1>
    <p class="text-sm text-muted-foreground">{{ $t("onboarding.steps.safety.intro") }}</p>

    <Card v-for="q in SAFETY_CHECK_QUESTIONS" :key="q.id" class="flex flex-row items-center justify-between gap-3 p-3">
      <span class="text-sm">{{ $t(q.labelKey) }}</span>
      <ToggleGroup
        type="single"
        variant="chip"
        size="sm"
        class="shrink-0"
        :model-value="answers[q.id] === true ? 'yes' : answers[q.id] === false ? 'no' : undefined"
        :aria-label="$t(q.labelKey)"
        @update:model-value="(v) => v && (answers[q.id] = v === 'yes')"
      >
        <ToggleGroupItem value="yes">{{ $t("onboarding.steps.safety.yes") }}</ToggleGroupItem>
        <ToggleGroupItem value="no">{{ $t("onboarding.steps.safety.no") }}</ToggleGroupItem>
      </ToggleGroup>
    </Card>

    <Alert v-if="status === 'MEDICAL_CLEARANCE_REQUIRED'" variant="critical">
      <template #icon><OctagonAlert /></template>
      <AlertDescription>{{ $t("onboarding.steps.safety.clearanceRequired") }}</AlertDescription>
    </Alert>
  </div>
</template>
