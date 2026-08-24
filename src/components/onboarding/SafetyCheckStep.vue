<script setup>
import { reactive, computed } from "vue";
import { SAFETY_CHECK_QUESTIONS, evaluateSafetyCheck } from "../../domain/safetyCheck.js";

const props = defineProps({ modelValue: { type: Object, required: true } });
const emit = defineEmits(["update:modelValue", "next"]);

const answers = reactive({ ...props.modelValue });
const allAnswered = computed(() =>
  SAFETY_CHECK_QUESTIONS.every((q) => answers[q.id] !== undefined),
);
const status = computed(() => (allAnswered.value ? evaluateSafetyCheck(answers) : null));

function submit() {
  emit("update:modelValue", { ...answers, status: status.value });
  emit("next");
}
</script>

<template>
  <h1>{{ $t("onboarding.safety.title") }}</h1>
  <p>{{ $t("onboarding.safety.intro") }}</p>

  <form class="form" @submit.prevent="submit">
    <fieldset v-for="q in SAFETY_CHECK_QUESTIONS" :key="q.id" class="question">
      <legend>{{ $t(q.labelKey) }}</legend>
      <label>
        <input type="radio" :name="q.id" :checked="answers[q.id] === true" @change="answers[q.id] = true" />
        {{ $t("onboarding.safety.yes") }}
      </label>
      <label>
        <input type="radio" :name="q.id" :checked="answers[q.id] === false" @change="answers[q.id] = false" />
        {{ $t("onboarding.safety.no") }}
      </label>
    </fieldset>

    <p v-if="status === 'MEDICAL_CLEARANCE_REQUIRED'" class="warning">
      {{ $t("onboarding.safety.clearanceRequired") }}
    </p>

    <button type="submit" :disabled="!allAnswered">
      {{ $t("common.next") }}
    </button>
  </form>
</template>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.question {
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  padding: var(--space-3);
  display: flex;
  align-items: center;
  gap: var(--space-4);
}

.question label {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  font-size: 0.9rem;
}

.warning {
  background: var(--color-surface);
  border: 1px solid var(--color-danger);
  color: var(--color-danger);
  border-radius: var(--radius);
  padding: var(--space-3);
}

button {
  padding: var(--space-3);
  border: none;
  border-radius: var(--radius);
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font-size: 1rem;
}

button:disabled {
  opacity: 0.5;
}
</style>
