<script setup>
import { computed, reactive, watch } from "vue";
import {
  NumberField,
  NumberFieldContent,
  NumberFieldInput,
  NumberFieldDecrement,
  NumberFieldIncrement,
} from "@/components/ui/number-field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { PROFILE_BOUNDS } from "@/lib/profileBounds.js";

// Spec Phase 4 §4.6 step 2 "Über dich": age/height/weight as NumberFields with large +/- (bigger
// touch targets than the old native number Inputs), prefilled with sensible defaults so the step is
// valid from the moment it's shown; sex as a ToggleGroup instead of the old <select>. Same v-model
// object shape as the former ProfileStep.vue slice of the profile record (age/height_cm/
// body_mass_kg/sex_for_reference_data) - profileStore.save() still gets exactly these fields.
// Bounds come from the shared PROFILE_BOUNDS (fix round 1: this step and ProfileEditSheet.vue had
// drifted to different age bounds).
const SEX_OPTIONS = ["unspecified", "male", "female"];
const BOUNDS = PROFILE_BOUNDS;

const props = defineProps({ modelValue: { type: Object, required: true } });
const emit = defineEmits(["update:modelValue", "update:valid"]);

const form = reactive({
  age: 35,
  height_cm: 175,
  body_mass_kg: 75,
  sex_for_reference_data: "unspecified",
  ...props.modelValue,
});

watch(form, () => emit("update:modelValue", { ...form }), { immediate: true, deep: true });

function inBounds(value, { min, max }) {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

const valid = computed(
  () =>
    inBounds(form.age, BOUNDS.age) &&
    inBounds(form.height_cm, BOUNDS.height_cm) &&
    inBounds(form.body_mass_kg, BOUNDS.body_mass_kg),
);
watch(valid, (v) => emit("update:valid", v), { immediate: true });
</script>

<template>
  <div class="flex flex-col gap-6">
    <h1>{{ $t("onboarding.steps.about.title") }}</h1>

    <div class="flex flex-col gap-1">
      <label class="metric-label" for="about-age">{{ $t("onboarding.steps.about.age") }}</label>
      <NumberField id="about-age" v-model="form.age" :min="BOUNDS.age.min" :max="BOUNDS.age.max" :step="1">
        <NumberFieldContent>
          <NumberFieldDecrement />
          <NumberFieldInput />
          <NumberFieldIncrement />
        </NumberFieldContent>
      </NumberField>
    </div>

    <div class="flex flex-col gap-1">
      <label class="metric-label" for="about-height">{{ $t("onboarding.steps.about.height") }}</label>
      <NumberField
        id="about-height"
        v-model="form.height_cm"
        :min="BOUNDS.height_cm.min"
        :max="BOUNDS.height_cm.max"
        :step="1"
      >
        <NumberFieldContent>
          <NumberFieldDecrement />
          <NumberFieldInput />
          <NumberFieldIncrement />
        </NumberFieldContent>
      </NumberField>
    </div>

    <div class="flex flex-col gap-1">
      <label class="metric-label" for="about-weight">{{ $t("onboarding.steps.about.bodyMass") }}</label>
      <NumberField
        id="about-weight"
        v-model="form.body_mass_kg"
        :min="BOUNDS.body_mass_kg.min"
        :max="BOUNDS.body_mass_kg.max"
        :step="0.5"
      >
        <NumberFieldContent>
          <NumberFieldDecrement />
          <NumberFieldInput />
          <NumberFieldIncrement />
        </NumberFieldContent>
      </NumberField>
    </div>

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
</template>
