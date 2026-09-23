<script setup>
import { computed, reactive, watch } from "vue";
import { Dumbbell, Layers, Sparkles, HeartPulse } from "@lucide/vue";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Card } from "@/components/ui/card";

// Spec Phase 4 §4.6 step 1 "Ziel": 2x2 goal ToggleGroup with the same lucide icon mapping as
// components/progress/ProfileEditSheet.vue (that component's comment already points back here),
// plus training experience as 5 Card-styled RadioGroup rows (label + one-line description) instead
// of the old <select>. OnboardingView.vue owns the single sticky "Weiter" button for all 5 steps, so
// this component never renders its own submit control - it just keeps its current form state and
// validity flowing upward via v-model/update:valid.
const GOAL_OPTIONS = ["strength", "hypertrophy", "mixed", "general_fitness"];
const GOAL_ICONS = { strength: Dumbbell, hypertrophy: Layers, mixed: Sparkles, general_fitness: HeartPulse };
const EXPERIENCE_OPTIONS = ["none", "beginner", "returning", "intermediate", "advanced"];

const props = defineProps({ modelValue: { type: Object, required: true } });
const emit = defineEmits(["update:modelValue", "update:valid"]);

const form = reactive({
  primary_goal: "strength",
  training_experience: "none",
  ...props.modelValue,
});

watch(form, () => emit("update:modelValue", { ...form }), { immediate: true, deep: true });

const valid = computed(() => !!form.primary_goal && !!form.training_experience);
watch(valid, (v) => emit("update:valid", v), { immediate: true });
</script>

<template>
  <div class="flex flex-col gap-6">
    <h1>{{ $t("onboarding.steps.goal.title") }}</h1>

    <div class="flex flex-col gap-2">
      <span class="metric-label">{{ $t("onboarding.steps.goal.goal") }}</span>
      <ToggleGroup
        type="single"
        variant="chip"
        class="grid grid-cols-2 gap-2"
        :model-value="form.primary_goal"
        :aria-label="$t('onboarding.steps.goal.goal')"
        @update:model-value="(v) => v && (form.primary_goal = v)"
      >
        <ToggleGroupItem
          v-for="opt in GOAL_OPTIONS"
          :key="opt"
          :value="opt"
          class="flex h-auto flex-col items-center gap-1.5 py-4"
        >
          <component :is="GOAL_ICONS[opt]" class="h-6 w-6" aria-hidden="true" />
          <span class="text-sm">{{ $t(`onboarding.steps.goal.goalOptions.${opt}`) }}</span>
        </ToggleGroupItem>
      </ToggleGroup>
    </div>

    <div class="flex flex-col gap-2">
      <span class="metric-label">{{ $t("onboarding.steps.goal.experience") }}</span>
      <RadioGroup v-model="form.training_experience" :aria-label="$t('onboarding.steps.goal.experience')">
        <Card
          v-for="opt in EXPERIENCE_OPTIONS"
          :key="opt"
          class="gap-0 p-0 shadow-none"
          :class="form.training_experience === opt ? 'border-primary' : ''"
        >
          <label class="flex min-h-11 cursor-pointer items-start gap-3 p-3">
            <RadioGroupItem :id="`goal-experience-${opt}`" :value="opt" class="mt-0.5 shrink-0" />
            <span class="flex flex-col">
              <span class="text-sm font-medium">{{ $t(`onboarding.steps.goal.experienceOptions.${opt}`) }}</span>
              <span class="text-xs text-muted-foreground">
                {{ $t(`onboarding.steps.goal.experienceDescriptions.${opt}`) }}
              </span>
            </span>
          </label>
        </Card>
      </RadioGroup>
    </div>
  </div>
</template>
