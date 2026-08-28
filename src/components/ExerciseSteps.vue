<script setup>
import { computed, onMounted } from "vue";
import { getHeroImageUrl } from "../assets/exerciseImages.js";
import { useProfileStore } from "../stores/profile.js";

const props = defineProps({
  exercise: { type: Object, required: true },
  open: { type: Boolean, default: false },
  // §31/§63: for bodyweight-ladder exercises TrainingView resolves which of the 5 difficulty rungs
  // is active this session (possibly just switched via chooseNextDifficultyVariation) and passes it
  // in here - defaults to variations[0] for every other exercise, which only ever has one variation.
  variation: { type: Object, default: null },
});

const profileStore = useProfileStore();
onMounted(() => {
  if (!profileStore.data) profileStore.load();
});

const activeVariation = computed(() => props.variation ?? props.exercise.variations[0]);

const heroImageUrl = computed(() =>
  getHeroImageUrl(activeVariation.value.heroImage, profileStore.data?.sex_for_reference_data),
);
</script>

<template>
  <details class="exercise-steps" :open="open">
    <summary>{{ $t("exerciseSteps.summary") }}</summary>
    <img
      v-if="heroImageUrl"
      :src="heroImageUrl"
      :alt="$t(`exercises.${exercise.id}.name`)"
      class="exercise-steps__image"
      width="320"
      height="240"
    />

    <!-- §31: only bodyweight-ladder variations carry a nameKey/notes (see exercises.js) - other
         exercises' sole variation has neither, so this stays hidden for them even though TrainingView
         always passes a resolved :variation (single-variation exercises just resolve to variations[0]). -->
    <p v-if="activeVariation.nameKey" class="exercise-steps__variation">
      {{ $t(activeVariation.nameKey) }}
      <span v-if="activeVariation.notes" class="exercise-steps__variation-note">{{ $t(activeVariation.notes) }}</span>
    </p>

    <details class="exercise-steps__sub">
      <summary>{{ $t("exerciseSteps.startPosition") }}</summary>
      <p class="exercise-steps__text">{{ $t(`exercises.${exercise.id}.startPosition`) }}</p>
    </details>

    <details class="exercise-steps__sub" open>
      <summary>{{ $t("exerciseSteps.execution") }}</summary>
      <ol>
        <li v-for="step in activeVariation.steps" :key="step.order">
          {{ $t(step.instructionKey) }}
        </li>
      </ol>
    </details>

    <details class="exercise-steps__sub exercise-steps__sub--errors">
      <summary>
        <svg class="exercise-steps__warning-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M12 3.5 2.5 20h19L12 3.5Z"
            stroke="currentColor"
            stroke-width="2"
            stroke-linejoin="round"
          />
          <path d="M12 9.5v5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          <circle cx="12" cy="17" r="1" fill="currentColor" />
        </svg>
        {{ $t("exerciseSteps.commonErrors") }}
      </summary>
      <ol>
        <li v-for="error in activeVariation.commonErrors" :key="error.order">
          {{ $t(error.instructionKey) }}
        </li>
      </ol>
    </details>
  </details>
</template>

<style scoped>
.exercise-steps {
  font-size: 0.85rem;
  color: var(--color-text-muted);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  padding: var(--space-2) var(--space-3);
}

summary {
  cursor: pointer;
  color: var(--color-accent);
}

.exercise-steps__image {
  display: block;
  width: 100%;
  max-width: 320px;
  height: auto;
  margin-top: var(--space-2);
  border-radius: var(--radius);
  background: var(--color-surface);
}

.exercise-steps__variation {
  margin: var(--space-2) 0 0;
  font-weight: var(--font-weight-semibold);
  color: var(--color-text);
}

.exercise-steps__variation-note {
  display: block;
  margin-top: var(--space-1);
  font-weight: normal;
  color: var(--color-text-muted);
}

.exercise-steps__sub {
  margin-top: var(--space-2);
  padding-top: var(--space-2);
  border-top: 1px solid var(--color-border);
}

.exercise-steps__sub summary {
  color: var(--color-text);
  font-weight: var(--font-weight-semibold);
}

.exercise-steps__sub--errors summary {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  color: var(--color-warning);
}

.exercise-steps__warning-icon {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

.exercise-steps__text {
  margin: var(--space-2) 0 0;
}

ol {
  margin: var(--space-2) 0 0;
  padding-left: var(--space-4);
  max-height: 3.25rem;
  overflow-y: auto;
}
</style>
