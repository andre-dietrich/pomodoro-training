<script setup>
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { EXERCISES } from "../data/exercises.js";
import {
  getEquipmentTags,
  getMovementCategory,
  MOVEMENT_CATEGORIES,
  getBodyRegion,
  BODY_REGIONS,
  EQUIPMENT_TAGS,
  DIFFICULTY_LEVELS,
} from "../data/exerciseFilters.js";
import ExerciseSteps from "../components/ExerciseSteps.vue";
import NavIcon from "../components/NavIcon.vue";

const { t } = useI18n();

const search = ref("");
// Mockup-Brief 2026-08-28, Batch 13 (Seite 6): 5 Kategorie-Tabs statt der bisherigen 6
// Muskelregionen-Chips - echte Tabs (immer genau eine aktiv, kein Toggle-off), Default die erste
// Kategorie, wie im Mockup-Screenshot ("Drücken" vorausgewählt).
const activeCategory = ref(MOVEMENT_CATEGORIES[0]);
const activeRegion = ref(null);
const activeEquipment = ref(null);
const activeDifficulty = ref(null);
const unilateralOnly = ref(false);
// Difficulty/unilateral/Region sind im Mockup hinter dem "Filter"-Button versteckt, nicht
// dauerhaft sichtbar wie Suche/Kategorie-Tabs/Geräte - reduziert die Standardansicht auf das
// Mockup-Niveau. Region-Filter (Nutzer-Wunsch 2026-08-28) landet hier statt in einer eigenen
// Top-Level-Reihe, weil er neben den Kategorie-Tabs sonst wie eine zweite, konkurrierende
// Primärnavigation wirken würde.
const filtersExpanded = ref(false);

function toggle(current, value) {
  return current === value ? null : value;
}

const hasActiveFilters = computed(
  () =>
    search.value || activeRegion.value || activeEquipment.value || activeDifficulty.value || unilateralOnly.value,
);

const filtered = computed(() => {
  const query = search.value.trim().toLowerCase();
  return EXERCISES.filter((exercise) => {
    if (getMovementCategory(exercise) !== activeCategory.value) return false;
    if (activeRegion.value && getBodyRegion(exercise) !== activeRegion.value) return false;
    if (activeEquipment.value && !getEquipmentTags(exercise).includes(activeEquipment.value)) return false;
    if (activeDifficulty.value && exercise.library_difficulty !== activeDifficulty.value) return false;
    if (unilateralOnly.value && !exercise.unilateral) return false;
    if (query && !t(`exercises.${exercise.id}.name`).toLowerCase().includes(query)) return false;
    return true;
  });
});

function resetFilters() {
  search.value = "";
  activeRegion.value = null;
  activeEquipment.value = null;
  activeDifficulty.value = null;
  unilateralOnly.value = false;
}

function difficultyLevel(exercise) {
  return DIFFICULTY_LEVELS.indexOf(exercise.library_difficulty);
}

const DIFFICULTY_PREFIX = { beginner: "+", intermediate: "++", advanced: "⇔" };

function difficultyPrefix(exercise) {
  return DIFFICULTY_PREFIX[exercise.library_difficulty] ?? "";
}

function hasEquipment(exercise) {
  return !getEquipmentTags(exercise).includes("none");
}

// Batch 10 (Mockup-Brief 2026-08-28, Seite 9): group the flat row list by movement_pattern with a
// small section header + count badge. Kept as a display-only grouping over the existing
// region/equipment/difficulty filters (orthogonal dimension, no second filter UI) - the pragmatic
// option from the Batch-10 plan, since a full second filter axis would complicate the Batch-7
// chip UX for little benefit.
const MOVEMENT_PATTERN_ORDER = [
  "horizontal_push",
  "vertical_push",
  "horizontal_pull",
  "vertical_pull",
  "knee_dominant",
  "hip_hinge",
  "shoulder_accessory",
  "core",
  "calf",
];

const groupedRows = computed(() => {
  const rows = [];
  for (const pattern of MOVEMENT_PATTERN_ORDER) {
    const exercisesInPattern = filtered.value.filter((exercise) => exercise.movement_pattern === pattern);
    if (exercisesInPattern.length === 0) continue;
    rows.push({ type: "header", pattern, count: exercisesInPattern.length });
    for (const exercise of exercisesInPattern) rows.push({ type: "exercise", exercise });
  }
  return rows;
});
</script>

<template>
  <h1>{{ $t("library.title") }}</h1>

  <div class="filters">
    <input
      v-model="search"
      type="search"
      name="exercise_search"
      class="filters__search"
      :placeholder="$t('library.searchPlaceholder')"
    />

    <!-- Mockup-Brief 2026-08-28, Batch 13 (Seite 6): 5 Kategorie-Tabs (Bewegungsmuster), ersetzen
         die bisherige Muskelregion-Chip-Reihe - andere Taxonomie, näher am Mockup. Echte Tabs
         (role="tablist"), nicht toggle-off-bar wie die übrigen Filter-Chips darunter. -->
    <div class="filters__row filters__row--tabs" role="tablist">
      <button
        v-for="category in MOVEMENT_CATEGORIES"
        :key="category"
        type="button"
        class="tab"
        role="tab"
        :aria-selected="activeCategory === category"
        :class="{ 'tab--active': activeCategory === category }"
        @click="activeCategory = category"
      >
        {{ $t(`library.categories.${category}`) }}
      </button>
    </div>

    <div class="filters__row">
      <button
        v-for="equipment in EQUIPMENT_TAGS"
        :key="equipment"
        type="button"
        class="chip"
        :class="{ 'chip--active': activeEquipment === equipment }"
        @click="activeEquipment = toggle(activeEquipment, equipment)"
      >
        {{ $t(`library.equipment.${equipment}`) }}
      </button>
      <button type="button" class="chip filters__toggle" @click="filtersExpanded = !filtersExpanded">
        <svg class="filters__toggle-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4 6h16M7 12h10M10 18h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        {{ $t("library.filterToggle") }}
      </button>
    </div>

    <!-- Nutzer-Wunsch 2026-08-28: Muskelregion-Filter wieder eingesetzt, jetzt als sekundärer
         Filter hinter "Filter" statt als konkurrierende Top-Level-Reihe neben den Kategorie-Tabs -
         andere, weiterhin nützliche Taxonomie (Zielmuskel statt Bewegungsmuster). -->
    <div v-if="filtersExpanded" class="filters__row">
      <button
        v-for="region in BODY_REGIONS"
        :key="region"
        type="button"
        class="chip"
        :class="{ 'chip--active': activeRegion === region }"
        @click="activeRegion = toggle(activeRegion, region)"
      >
        {{ $t(`library.regions.${region}`) }}
      </button>
    </div>

    <div v-if="filtersExpanded" class="filters__row">
      <button
        v-for="level in DIFFICULTY_LEVELS"
        :key="level"
        type="button"
        class="chip"
        :class="{ 'chip--active': activeDifficulty === level }"
        @click="activeDifficulty = toggle(activeDifficulty, level)"
      >
        {{ $t(`library.difficulty.${level}`) }}
      </button>
      <button
        type="button"
        class="chip"
        :class="{ 'chip--active': unilateralOnly }"
        @click="unilateralOnly = !unilateralOnly"
      >
        {{ $t("library.unilateral") }}
      </button>
    </div>
  </div>

  <TransitionGroup name="row" tag="div" class="list card">
    <template v-for="row in groupedRows" :key="row.type === 'header' ? `header-${row.pattern}` : row.exercise.id">
      <h4 v-if="row.type === 'header'" class="exercise-row__group-header">
        {{ $t(`library.movementPatterns.${row.pattern}`) }}
        <span class="exercise-row__group-count">{{ row.count }}</span>
      </h4>
      <article v-else class="exercise-row">
        <div class="exercise-row__top">
          <div class="exercise-row__info">
            <h3 class="exercise-row__name">{{ $t(`exercises.${row.exercise.id}.name`) }}</h3>
            <p class="exercise-row__target">{{ $t(`exercises.${row.exercise.id}.target`) }}</p>
          </div>
          <div class="exercise-row__meta">
            <span
              class="exercise-row__difficulty"
              :aria-label="$t(`library.difficulty.${row.exercise.library_difficulty}`)"
            >
              <span aria-hidden="true">{{ difficultyPrefix(row.exercise) }}</span>
              {{ $t(`library.difficulty.${row.exercise.library_difficulty}`) }}
            </span>
            <NavIcon
              v-if="hasEquipment(row.exercise)"
              icon="dumbbell"
              class="exercise-row__equipment-icon"
              role="img"
              :aria-label="getEquipmentTags(row.exercise).map((tag) => $t(`library.equipment.${tag}`)).join(', ')"
            />
            <svg class="exercise-row__chevron" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M9 6l6 6-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </div>
        </div>
        <ExerciseSteps :exercise="row.exercise" />
      </article>
    </template>
  </TransitionGroup>

  <Transition name="fade">
    <div v-if="filtered.length === 0" class="empty">
      <p>{{ $t("library.noResults") }}</p>
      <button v-if="hasActiveFilters" type="button" class="btn" @click="resetFilters">
        {{ $t("library.resetFilters") }}
      </button>
    </div>
  </Transition>
</template>

<style scoped>
.filters {
  position: sticky;
  top: 0;
  z-index: 5;
  background: var(--color-bg);
  padding: var(--space-2) 0 var(--space-3);
  margin-bottom: var(--space-3);
  border-bottom: 1px solid var(--color-border);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.filters__search {
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: var(--font-size-base);
}

.filters__row {
  display: flex;
  gap: var(--space-2);
  overflow-x: auto;
  scroll-snap-type: x proximity;
  padding-bottom: 2px;
}

.chip {
  flex: none;
  scroll-snap-align: start;
  padding: var(--space-1) var(--space-3);
  border-radius: var(--radius-pill);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  white-space: nowrap;
  transition: transform 100ms;
}

.chip:active {
  transform: scale(0.96);
}

.chip--active {
  border-color: var(--color-accent);
  color: var(--color-accent);
  font-weight: var(--font-weight-semibold);
}

/* Batch 13 (catchier, Mockup-Brief Seite 6): Kategorie-Tabs bekommen mehr visuelles Gewicht als
   die übrigen Filter-Chips (gefüllte Fläche statt nur Rand/Textfarbe) - echte Tabs (immer eine
   aktiv), keine Toggle-off-Chips. */
.filters__row--tabs {
  gap: var(--space-2);
}

.tab {
  flex: none;
  scroll-snap-align: start;
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-pill);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  white-space: nowrap;
  transition: transform 100ms;
}

.tab:active {
  transform: scale(0.96);
}

.tab--active {
  border-color: var(--color-accent);
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font-weight: var(--font-weight-semibold);
}

.filters__toggle {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  margin-left: auto;
}

.filters__toggle-icon {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

.list {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.exercise-row {
  padding: var(--space-3);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.exercise-row + .exercise-row {
  border-top: 1px solid var(--color-border);
}

.exercise-row__group-header {
  margin: 0;
  padding: var(--space-3) var(--space-3) var(--space-1);
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-muted);
  border-top: 1px solid var(--color-border);
}

.exercise-row__group-header:first-child {
  border-top: none;
}

.exercise-row__group-count {
  padding: 0 var(--space-2);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-regular);
}

.exercise-row__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.exercise-row__info {
  min-width: 0;
}

.exercise-row__name {
  margin: 0;
  font-size: var(--font-size-base);
}

.exercise-row__target {
  margin: 2px 0 0;
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.exercise-row__meta {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex: none;
  color: var(--color-text-muted);
}

.exercise-row__difficulty {
  font-size: var(--font-size-xs);
  white-space: nowrap;
}

.exercise-row__equipment-icon {
  width: 18px;
  height: 18px;
}

.exercise-row__chevron {
  width: 18px;
  height: 18px;
  transition: transform 150ms ease-out;
}

.exercise-row:has(.exercise-steps[open]) .exercise-row__chevron {
  transform: rotate(90deg);
}

.exercise-row :deep(.exercise-steps) {
  margin-top: var(--space-1);
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-3);
  padding: var(--space-6) 0;
  color: var(--color-text-muted);
}

.row-move,
.row-enter-active,
.row-leave-active {
  transition:
    opacity 150ms,
    transform 200ms ease-out;
}

.row-enter-from,
.row-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.row-leave-active {
  position: absolute;
  width: 100%;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 200ms;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .chip,
  .row-move,
  .row-enter-active,
  .row-leave-active,
  .exercise-row__chevron,
  .fade-enter-active,
  .fade-leave-active {
    transition: none !important;
  }
}
</style>
