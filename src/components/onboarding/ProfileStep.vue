<script setup>
import { reactive } from "vue";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const props = defineProps({ modelValue: { type: Object, required: true } });
const emit = defineEmits(["update:modelValue", "next"]);

// Mockup-Brief 2026-08-28, Batch 12 Punkt 1: 2x2-Icon-Grid statt <select>, gleiches
// Chip-Interaktionsmuster wie ExerciseLibraryView.vue/RecoveryCheckIn.vue (aktiver Zustand per
// Border/Farbe, keine neue Auswahl-Pattern). Feld/Werte unverändert (kein neues Domain-Konzept).
const GOAL_OPTIONS = ["strength", "hypertrophy", "mixed", "general_fitness"];

const form = reactive({ primary_goal: "strength", ...props.modelValue });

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
      <Input v-model.number="form.age" name="age" type="number" min="10" max="100" required />
    </label>

    <label>
      {{ $t("onboarding.profile.sex") }}
      <Select v-model="form.sex_for_reference_data" name="sex_for_reference_data">
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="unspecified">{{ $t("onboarding.profile.sexOptions.unspecified") }}</SelectItem>
          <SelectItem value="male">{{ $t("onboarding.profile.sexOptions.male") }}</SelectItem>
          <SelectItem value="female">{{ $t("onboarding.profile.sexOptions.female") }}</SelectItem>
        </SelectContent>
      </Select>
    </label>

    <label>
      {{ $t("onboarding.profile.bodyMass") }}
      <Input v-model.number="form.body_mass_kg" name="body_mass_kg" type="number" step="0.1" min="20" required />
    </label>

    <label>
      {{ $t("onboarding.profile.height") }}
      <Input v-model.number="form.height_cm" name="height_cm" type="number" min="100" max="230" required />
    </label>

    <label>
      {{ $t("onboarding.profile.experience") }}
      <Select v-model="form.training_experience" name="training_experience" required>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem
            v-for="opt in ['none', 'beginner', 'returning', 'intermediate', 'advanced']"
            :key="opt"
            :value="opt"
          >
            {{ $t(`onboarding.profile.experienceOptions.${opt}`) }}
          </SelectItem>
        </SelectContent>
      </Select>
    </label>

    <div class="field-group">
      <span class="field-group__label">{{ $t("onboarding.profile.goal") }}</span>
      <div class="goal-grid" role="radiogroup" :aria-label="$t('onboarding.profile.goal')">
        <button
          v-for="opt in GOAL_OPTIONS"
          :key="opt"
          type="button"
          class="goal-chip"
          :class="{ 'goal-chip--active': form.primary_goal === opt }"
          role="radio"
          :aria-checked="form.primary_goal === opt"
          @click="form.primary_goal = opt"
        >
          <svg
            class="goal-chip__icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path v-if="opt === 'strength'" d="M4 10v4M2 9.5v5M8 7v10M6 7h4v10H6zM18 7h-4v10h4zM16 7v10M22 9.5v5M20 10v4" />
            <path
              v-else-if="opt === 'hypertrophy'"
              d="M7 20c-1-4 .5-7 3-9 1.5-1.2 1-3.3 3-4 2.5-.9 5 .8 5 3.5 0 2.2-1.3 3.7-3 4.5-1.8.9-2 3-1 5z"
            />
            <g v-else-if="opt === 'mixed'">
              <circle cx="9" cy="12" r="6" />
              <circle cx="15" cy="12" r="6" />
            </g>
            <path v-else d="M3 12h4l2-6 4 12 2-6h6" />
          </svg>
          <span>{{ $t(`onboarding.profile.goalOptions.${opt}`) }}</span>
        </button>
      </div>
    </div>

    <label>
      {{ $t("onboarding.profile.daysPerWeek") }}
      <Input v-model.number="form.available_days_per_week" name="available_days_per_week" type="number" min="1" max="7" required />
    </label>

    <label>
      {{ $t("onboarding.profile.sessionsPerDay") }}
      <Input
        v-model.number="form.preferred_micro_sessions_per_day"
        name="preferred_micro_sessions_per_day"
        type="number"
        min="1"
        max="12"
        required
      />
    </label>

    <Button type="submit" class="mt-4">{{ $t("common.next") }}</Button>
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

.field-group {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.field-group__label {
  font-size: 0.9rem;
  color: var(--color-text-muted);
}

/* Mockup Seite 2: 2x2-Icon-Grid, gleiches Chip-Aktiv-Muster wie
   ExerciseLibraryView.vue/RecoveryCheckIn.vue (Border+Farbe statt separater Checkbox). */
.goal-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--space-2);
}

.goal-chip {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-1);
  padding: var(--space-3);
  border-radius: var(--radius);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  transition: transform 100ms;
}

.goal-chip:active {
  transform: scale(0.96);
}

.goal-chip--active {
  border-color: var(--color-accent);
  color: var(--color-accent);
  font-weight: var(--font-weight-semibold);
}

.goal-chip__icon {
  width: 28px;
  height: 28px;
}
</style>
