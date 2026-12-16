<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { Undo2 } from "@lucide/vue";
import ExercisePose from "./ExercisePose.vue";

const props = defineProps({
  exercise: { type: Object, required: true },
  variation: { type: Object, required: true },
  sex: String,
});
const { t, te } = useI18n();
const wide = computed(() =>
  ["dumbbell_bench_press", "push_up", "hip_thrust", "dumbbell_row"].includes(props.exercise.id),
);

function cue(phase) {
  const base = `exercises.${props.exercise.id}`;
  const override = `${base}.variations.${props.variation.id}.${phase}`;
  return t(te(override) ? override : `${base}.guide.${phase}`);
}
</script>

<template>
  <figure class="guide" :class="{ 'guide--wide': wide }">
    <div class="guide__pair">
      <div v-for="phase in ['start', 'target']" :key="phase" class="guide__phase">
        <strong>{{ t(`exerciseSteps.${phase}`) }}</strong>
        <ExercisePose :exercise="exercise" :variation="variation" :sex="sex" :target="phase === 'target'" />
        <span>{{ cue(phase) }}</span>
      </div>
    </div>
    <figcaption>
      <Undo2 :size="17" aria-hidden="true" />
      <strong>{{ t("exerciseSteps.return") }}</strong>
      <span>{{ cue("return") }}</span>
    </figcaption>
  </figure>
</template>

<style scoped>
.guide {
  container-type: inline-size;
  background: #f4f6fb;
  color: #1a1d29;
  border-radius: var(--radius);
  font-size: var(--font-size-sm);
  line-height: 1.4;
  overflow-wrap: anywhere;
  margin: 0 auto;
  width: 100%;
  max-width: 46rem;
}
.guide__pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  padding: var(--space-3) 0;
}
.guide__phase {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: 0 var(--space-3);
}
.guide__phase + .guide__phase {
  border-left: 1px solid #cdd3df;
}
.guide__phase svg {
  display: block;
  width: 100%;
  height: auto;
  max-height: 224px;
}
.guide strong,
figcaption svg {
  color: #086c60;
}
figcaption {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  border-top: 1px solid #cdd3df;
  padding: var(--space-3);
}
figcaption strong,
figcaption svg {
  flex: none;
}
figcaption svg {
  margin-top: 1px;
}
@container (max-width: 440px) {
  .guide--wide .guide__pair {
    grid-template-columns: 1fr;
    gap: var(--space-3);
  }
  .guide--wide .guide__phase + .guide__phase {
    border-left: 0;
    border-top: 1px solid #cdd3df;
    padding-top: var(--space-3);
  }
  .guide--wide .guide__phase svg {
    max-height: 140px;
  }
}
</style>
