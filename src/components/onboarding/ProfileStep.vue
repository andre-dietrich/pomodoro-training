<script setup>
import { reactive } from "vue";

const props = defineProps({ modelValue: { type: Object, required: true } });
const emit = defineEmits(["update:modelValue", "next"]);

const form = reactive({ ...props.modelValue });

function submit() {
  emit("update:modelValue", { ...form });
  emit("next");
}
</script>

<template>
  <h1>{{ $t("onboarding.profile.title") }}</h1>
  <form class="form" @submit.prevent="submit">
    <label>
      {{ $t("onboarding.profile.age") }}
      <input v-model.number="form.age" name="age" type="number" min="10" max="100" required />
    </label>

    <label>
      {{ $t("onboarding.profile.sex") }}
      <select v-model="form.sex_for_reference_data" name="sex_for_reference_data">
        <option value="unspecified">{{ $t("onboarding.profile.sexOptions.unspecified") }}</option>
        <option value="male">{{ $t("onboarding.profile.sexOptions.male") }}</option>
        <option value="female">{{ $t("onboarding.profile.sexOptions.female") }}</option>
      </select>
    </label>

    <label>
      {{ $t("onboarding.profile.bodyMass") }}
      <input v-model.number="form.body_mass_kg" name="body_mass_kg" type="number" step="0.1" min="20" required />
    </label>

    <label>
      {{ $t("onboarding.profile.height") }}
      <input v-model.number="form.height_cm" name="height_cm" type="number" min="100" max="230" required />
    </label>

    <label>
      {{ $t("onboarding.profile.experience") }}
      <select v-model="form.training_experience" name="training_experience" required>
        <option
          v-for="opt in ['none', 'beginner', 'returning', 'intermediate', 'advanced']"
          :key="opt"
          :value="opt"
        >
          {{ $t(`onboarding.profile.experienceOptions.${opt}`) }}
        </option>
      </select>
    </label>

    <label>
      {{ $t("onboarding.profile.goal") }}
      <select v-model="form.primary_goal" name="primary_goal" required>
        <option
          v-for="opt in ['strength', 'hypertrophy', 'mixed', 'general_fitness']"
          :key="opt"
          :value="opt"
        >
          {{ $t(`onboarding.profile.goalOptions.${opt}`) }}
        </option>
      </select>
    </label>

    <label>
      {{ $t("onboarding.profile.daysPerWeek") }}
      <input v-model.number="form.available_days_per_week" name="available_days_per_week" type="number" min="1" max="7" required />
    </label>

    <label>
      {{ $t("onboarding.profile.sessionsPerDay") }}
      <input
        v-model.number="form.preferred_micro_sessions_per_day"
        name="preferred_micro_sessions_per_day"
        type="number"
        min="1"
        max="12"
        required
      />
    </label>

    <button type="submit">{{ $t("common.next") }}</button>
  </form>
</template>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

label {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  font-size: 0.9rem;
  color: var(--color-text-muted);
}

input,
select {
  padding: var(--space-2);
  border-radius: var(--radius);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 1rem;
}

button {
  margin-top: var(--space-4);
  padding: var(--space-3);
  border: none;
  border-radius: var(--radius);
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font-size: 1rem;
}
</style>
