<script setup>
import { reactive, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { Dumbbell, Layers, Sparkles, HeartPulse } from "@lucide/vue";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import {
  NumberField,
  NumberFieldContent,
  NumberFieldInput,
  NumberFieldDecrement,
  NumberFieldIncrement,
} from "@/components/ui/number-field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useProfileStore } from "../../stores/profile.js";
import { PROFILE_BOUNDS } from "@/lib/profileBounds.js";

// Spec Phase 4 §4.3 "Du" ("Profil"-Zeilen → ProfileEditSheet(profileStore.update)) + §4.6 (2x2-Ziel-
// ToggleGroup mit denselben lucide-Icons wie das Onboarding: Dumbbell/Layers/Sparkles/HeartPulse).
// profileStore.update() bildet selbst den Diff gegen das aktuelle Profil (siehe stores/profile.js) -
// diese Komponente reicht deshalb einfach den ganzen Formularstand durch, statt selbst zu
// vergleichen; nur echte Änderungen landen in profileHistory (README §103).
const GOAL_OPTIONS = ["strength", "hypertrophy", "mixed", "general_fitness"];
const GOAL_ICONS = { strength: Dumbbell, hypertrophy: Layers, mixed: Sparkles, general_fitness: HeartPulse };
const EXPERIENCE_OPTIONS = ["none", "beginner", "returning", "intermediate", "advanced"];
const SEX_OPTIONS = ["unspecified", "male", "female"];

const props = defineProps({ open: { type: Boolean, default: false } });
const emit = defineEmits(["update:open"]);

const { t } = useI18n();
const { toast } = useToast();
const profileStore = useProfileStore();

const form = reactive({
  age: null,
  height_cm: null,
  body_mass_kg: null,
  primary_goal: "strength",
  training_experience: "none",
  sex_for_reference_data: "unspecified",
});

function resetForm() {
  const data = profileStore.data ?? {};
  form.age = data.age ?? null;
  form.height_cm = data.height_cm ?? null;
  form.body_mass_kg = data.body_mass_kg ?? null;
  form.primary_goal = data.primary_goal ?? "strength";
  form.training_experience = data.training_experience ?? "none";
  form.sex_for_reference_data = data.sex_for_reference_data ?? "unspecified";
}

watch(
  () => props.open,
  (open) => {
    if (open) resetForm();
  },
);

// Saving guard + destructive toast on failure - same pattern as Onboarding/Assessment.
const saving = ref(false);

async function save() {
  if (saving.value) return;
  saving.value = true;
  try {
    await profileStore.update({
      age: form.age,
      height_cm: form.height_cm,
      body_mass_kg: form.body_mass_kg,
      primary_goal: form.primary_goal,
      training_experience: form.training_experience,
      sex_for_reference_data: form.sex_for_reference_data,
    });
    toast({ title: t("common.saved"), variant: "success" });
    emit("update:open", false);
  } catch (error) {
    console.error("profile save failed", error);
    toast({ title: t("common.saveError"), variant: "destructive" });
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <Sheet :open="open" @update:open="$emit('update:open', $event)">
    <SheetContent side="bottom" class="max-h-[90dvh] overflow-y-auto">
      <SheetHeader class="text-left">
        <SheetTitle>{{ $t("athlete.edit.title") }}</SheetTitle>
        <SheetDescription class="sr-only">{{ $t("athlete.edit.description") }}</SheetDescription>
      </SheetHeader>

      <div class="flex flex-col gap-4">
        <div class="grid grid-cols-2 gap-3">
          <div class="flex flex-col gap-1">
            <label class="metric-label" for="edit-age">{{ $t("onboarding.steps.about.age") }}</label>
            <NumberField id="edit-age" v-model="form.age" :min="PROFILE_BOUNDS.age.min" :max="PROFILE_BOUNDS.age.max" :step="1">
              <NumberFieldContent>
                <NumberFieldDecrement />
                <NumberFieldInput />
                <NumberFieldIncrement />
              </NumberFieldContent>
            </NumberField>
          </div>
          <div class="flex flex-col gap-1">
            <label class="metric-label" for="edit-height">{{ $t("onboarding.steps.about.height") }}</label>
            <NumberField
              id="edit-height"
              v-model="form.height_cm"
              :min="PROFILE_BOUNDS.height_cm.min"
              :max="PROFILE_BOUNDS.height_cm.max"
              :step="1"
            >
              <NumberFieldContent>
                <NumberFieldDecrement />
                <NumberFieldInput />
                <NumberFieldIncrement />
              </NumberFieldContent>
            </NumberField>
          </div>
        </div>

        <div class="flex flex-col gap-1">
          <label class="metric-label" for="edit-weight">{{ $t("onboarding.steps.about.bodyMass") }}</label>
          <NumberField
            id="edit-weight"
            v-model="form.body_mass_kg"
            :min="PROFILE_BOUNDS.body_mass_kg.min"
            :max="PROFILE_BOUNDS.body_mass_kg.max"
            :step="0.5"
          >
            <NumberFieldContent>
              <NumberFieldDecrement />
              <NumberFieldInput />
              <NumberFieldIncrement />
            </NumberFieldContent>
          </NumberField>
        </div>

        <Separator />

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
              class="flex h-auto flex-col items-center gap-1 py-3"
            >
              <component :is="GOAL_ICONS[opt]" class="h-5 w-5" aria-hidden="true" />
              <span class="text-xs">{{ $t(`onboarding.steps.goal.goalOptions.${opt}`) }}</span>
            </ToggleGroupItem>
          </ToggleGroup>
        </div>

        <Separator />

        <div class="flex flex-col gap-2">
          <span class="metric-label">{{ $t("onboarding.steps.goal.experience") }}</span>
          <RadioGroup v-model="form.training_experience" :aria-label="$t('onboarding.steps.goal.experience')">
            <label
              v-for="opt in EXPERIENCE_OPTIONS"
              :key="opt"
              class="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 hover:bg-muted"
            >
              <RadioGroupItem :id="`edit-experience-${opt}`" :value="opt" />
              <span class="text-sm">{{ $t(`onboarding.steps.goal.experienceOptions.${opt}`) }}</span>
            </label>
          </RadioGroup>
        </div>

        <Separator />

        <div class="flex flex-col gap-2">
          <span class="metric-label">{{ $t("onboarding.steps.about.sex") }}</span>
          <ToggleGroup
            type="single"
            variant="chip"
            class="flex-wrap justify-start"
            :model-value="form.sex_for_reference_data"
            :aria-label="$t('onboarding.steps.about.sex')"
            @update:model-value="(v) => v && (form.sex_for_reference_data = v)"
          >
            <ToggleGroupItem v-for="opt in SEX_OPTIONS" :key="opt" :value="opt">
              {{ $t(`onboarding.steps.about.sexOptions.${opt}`) }}
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>

      <Button type="button" size="lg" class="w-full" :disabled="saving" @click="save">{{ $t("athlete.edit.save") }}</Button>
    </SheetContent>
  </Sheet>
</template>
