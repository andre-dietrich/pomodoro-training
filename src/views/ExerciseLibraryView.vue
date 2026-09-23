<script setup>
import { ref, computed, watch, onMounted } from "vue";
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
  getDifficultyTone,
} from "../data/exerciseFilters.js";
import { getHeroImageUrl } from "../assets/exerciseImages.js";
import { useProfileStore } from "../stores/profile.js";
import { useFavoritesStore } from "../stores/favorites.js";
import { useExerciseAvailabilityStore } from "../stores/exerciseAvailability.js";
import ExerciseDetail from "../components/library/ExerciseDetail.vue";
import EmptyState from "../components/EmptyState.vue";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from "@/components/ui/sheet";
import { Search, X, SlidersHorizontal, ChevronRight } from "@lucide/vue";

const { t } = useI18n();

// ExerciseDetail.vue liest diese Stores direkt (gleiche Pinia-Instanz), lädt sie aber nicht selbst -
// einmaliges Laden hier vermeidet wiederholte IndexedDB-Reads bei jedem Auf-/Zuklappen einer Zeile.
const profileStore = useProfileStore();
const favoritesStore = useFavoritesStore();
const availabilityStore = useExerciseAvailabilityStore();
onMounted(() => {
  if (!profileStore.data) profileStore.load();
  favoritesStore.load();
  availabilityStore.load();
});

const search = ref("");
// Mockup-Brief 2026-08-28, Batch 13 (Seite 6): 5 Kategorie-Tabs statt der bisherigen 6
// Muskelregionen-Chips - echte Tabs (immer genau eine aktiv, kein Toggle-off), Default die erste
// Kategorie, wie im Mockup-Screenshot ("Drücken" vorausgewählt).
const activeCategory = ref(MOVEMENT_CATEGORIES[0]);
const activeRegion = ref(null);
const activeEquipment = ref(null);
const activeDifficulty = ref(null);
const unilateralOnly = ref(false);
// Spec §4.4: Ausrüstung/Region/Schwierigkeit/Unilateral sind sekundäre Filter, die hinter einem
// Filter-Button in einem Sheet liegen - reduziert die dauerhaft sichtbare Filterzeile auf Suche +
// Kategorie-Tabs (2-Zeilen-Budget). Region-Filter (Nutzer-Wunsch 2026-08-28) landet hier statt in
// einer eigenen Top-Level-Reihe, weil er neben den Kategorie-Tabs sonst wie eine zweite,
// konkurrierende Primärnavigation wirken würde.
const filterSheetOpen = ref(false);

const hasActiveFilters = computed(
  () =>
    search.value || activeRegion.value || activeEquipment.value || activeDifficulty.value || unilateralOnly.value,
);

// Zähl-Badge auf dem Filter-Button (§4.4): nur die Sheet-internen Filter, nicht die Suche.
const activeSecondaryFilterCount = computed(
  () =>
    [activeEquipment.value, activeRegion.value, activeDifficulty.value].filter((v) => v != null).length +
    (unilateralOnly.value ? 1 : 0),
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

function hasEquipment(exercise) {
  return !getEquipmentTags(exercise).includes("none");
}

function thumbnailUrl(exercise) {
  return getHeroImageUrl(exercise.variations[0].heroImage, profileStore.data?.sex_for_reference_data);
}

function equipmentLabel(exercise) {
  return getEquipmentTags(exercise)
    .map((tag) => t(`library.equipment.${tag}`))
    .join(", ");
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

// Mockup-Brief 2026-08-28, Seite 6: Icons vor den 5 Kategorie-Tabs, gleicher Stroke-Stil wie die
// lucide Nav-Icons (viewBox 24x24, stroke-width 1.5) - eigene Körperregion-Glyphen ohne
// lucide-Entsprechung (lucide-Sweep Task 19: bewusst NICHT migriert, siehe Task-Report), nur in
// dieser View gebraucht, daher lokal statt einer neuen Icon-Komponente. Grobe, wiedererkennbare
// Metaphern (Pfeil weg/heran, Beine, Drehung, Kreis), keine pixelgenaue Rekonstruktion der
// Mockup-Icons möglich (Rasterbild, keine Vektordaten).
const CATEGORY_ICON_PATHS = {
  push: "M4 12h12 M12 6l6 6-6 6",
  pull: "M20 12H8 M12 6l-6 6 6 6",
  legs: "M8 21 12 7 16 21 M9 7h6",
  hip: "M12 4a8 8 0 1 0 8 8 M16 4v4h-4",
  core: "M12 4a8 8 0 1 0 0.01 0 M12 10a2 2 0 1 0 0.01 0",
};

// Mobile: Zeile antippen klappt die Detailfläche darunter auf (max. eine gleichzeitig) - kein
// natives <details> pro Zeile, weil ExerciseDetail auch Cross-Navigation ("Ähnliche Übungen") zu
// einer ANDEREN Zeile braucht, was mit unabhängigen <details>-Elementen nicht sauber ginge.
const mobileExpandedId = ref(null);
function toggleMobile(id) {
  mobileExpandedId.value = mobileExpandedId.value === id ? null : id;
}

// Desktop: Liste + Detail-Panel nebeneinander, Auswahl per Klick statt Aufklappen. Default: erste
// gefilterte Übung, damit das Panel nie leer ist; springt beim Filterwechsel nach, falls die
// bisherige Auswahl aus der Liste fällt.
const desktopSelectedId = ref(filtered.value[0]?.id ?? null);
watch(filtered, (list) => {
  if (!list.some((exercise) => exercise.id === desktopSelectedId.value)) {
    desktopSelectedId.value = list[0]?.id ?? null;
  }
});
const desktopSelected = computed(() => EXERCISES.find((exercise) => exercise.id === desktopSelectedId.value) ?? null);
</script>

<template>
  <h1>{{ $t("library.title") }}</h1>

  <div class="filters">
    <!-- Spec §4.4: Zeile 1 = Suche (Search-Icon links, X löscht) + Filter-Button (kompakt statt
         als dritte Zeile - die 5 Kategorie-Tabs in Zeile 2 brauchen die volle Breite auf 390px). -->
    <div class="filters__row filters__row--search">
      <div class="filters__search-field">
        <Search class="filters__search-icon" aria-hidden="true" />
        <Input
          v-model="search"
          type="text"
          name="exercise_search"
          class="filters__search-input"
          :class="{ 'filters__search-input--clearable': search }"
          :placeholder="$t('library.searchPlaceholder')"
        />
        <button
          v-if="search"
          type="button"
          class="filters__search-clear"
          :aria-label="$t('library.search.clear')"
          @click="search = ''"
        >
          <X aria-hidden="true" />
        </button>
      </div>
      <Button type="button" variant="outline" size="sm" class="filters__filter-btn" @click="filterSheetOpen = true">
        <SlidersHorizontal aria-hidden="true" />
        {{ $t("library.filterToggle") }}
        <Badge v-if="activeSecondaryFilterCount > 0" variant="secondary" class="filters__filter-count">
          {{ activeSecondaryFilterCount }}
        </Badge>
      </Button>
    </div>

    <!-- Mockup-Brief 2026-08-28, Batch 13 (Seite 6): 5 Kategorie-Tabs (Bewegungsmuster), ersetzen
         die bisherige Muskelregion-Chip-Reihe - andere Taxonomie, näher am Mockup. -->
    <Tabs :model-value="activeCategory" @update:model-value="(v) => (activeCategory = v)">
      <TabsList variant="pills" class="filters__row filters__row--tabs h-auto">
        <TabsTrigger v-for="category in MOVEMENT_CATEGORIES" :key="category" :value="category">
          <svg class="tab__icon mr-1" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path :d="CATEGORY_ICON_PATHS[category]" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          {{ $t(`library.categories.${category}`) }}
        </TabsTrigger>
      </TabsList>
    </Tabs>
  </div>

  <!-- Spec §4.4: Ausrüstung/Region/Schwierigkeit/Unilateral als Sekundärfilter im Sheet, nicht
       mehr dauerhaft sichtbar - hält den Filterblock oben auf zwei Zeilen. -->
  <Sheet v-model:open="filterSheetOpen">
    <SheetContent side="bottom" class="max-h-[90dvh] overflow-y-auto">
      <SheetHeader class="text-left">
        <SheetTitle>{{ $t("library.filterSheet.title") }}</SheetTitle>
        <SheetDescription class="sr-only">{{ $t("library.filterSheet.title") }}</SheetDescription>
      </SheetHeader>

      <div class="flex flex-col gap-4">
        <ToggleGroup
          type="single"
          class="flex-wrap justify-start gap-2"
          :model-value="activeEquipment"
          @update:model-value="(v) => (activeEquipment = v ?? null)"
        >
          <ToggleGroupItem v-for="equipment in EQUIPMENT_TAGS" :key="equipment" :value="equipment" variant="chip">
            {{ $t(`library.equipment.${equipment}`) }}
          </ToggleGroupItem>
        </ToggleGroup>

        <ToggleGroup
          type="single"
          class="flex-wrap justify-start gap-2"
          :model-value="activeRegion"
          @update:model-value="(v) => (activeRegion = v ?? null)"
        >
          <ToggleGroupItem v-for="region in BODY_REGIONS" :key="region" :value="region" variant="chip">
            {{ $t(`library.regions.${region}`) }}
          </ToggleGroupItem>
        </ToggleGroup>

        <div class="flex flex-wrap items-center gap-2">
          <ToggleGroup
            type="single"
            class="flex-wrap justify-start gap-2"
            :model-value="activeDifficulty"
            @update:model-value="(v) => (activeDifficulty = v ?? null)"
          >
            <ToggleGroupItem v-for="level in DIFFICULTY_LEVELS" :key="level" :value="level" variant="chip">
              {{ $t(`library.difficulty.${level}`) }}
            </ToggleGroupItem>
          </ToggleGroup>
          <Toggle :model-value="unilateralOnly" variant="chip" @update:model-value="(v) => (unilateralOnly = v)">
            {{ $t("library.unilateral") }}
          </Toggle>
        </div>
      </div>

      <SheetFooter>
        <Button type="button" variant="ghost" @click="resetFilters">
          {{ $t("library.filterSheet.reset") }}
        </Button>
      </SheetFooter>
    </SheetContent>
  </Sheet>

  <!-- Mobile (< 900px): gruppierte Liste, Zeile antippen klappt ExerciseDetail darunter auf.
       mobile-only muss auf einem eigenen Element dieser SFC sitzen (nicht auf Card direkt) -
       an ein Child weitergereichte class landet auf dessen Root mit DESSEN scoped data-v-Attribut,
       wodurch die @media-Regel hier nicht mehr greifen würde. -->
  <div v-if="groupedRows.length > 0" class="mobile-only">
    <Card class="list">
      <TransitionGroup name="row" tag="div">
        <template v-for="row in groupedRows" :key="row.type === 'header' ? `header-${row.pattern}` : row.exercise.id">
        <h4 v-if="row.type === 'header'" class="exercise-row__group-header">
          {{ $t(`library.movementPatterns.${row.pattern}`) }}
          <span class="exercise-row__group-count">{{ row.count }}</span>
        </h4>
        <article v-else class="exercise-row">
          <button type="button" class="exercise-row__top" @click="toggleMobile(row.exercise.id)">
            <img v-if="thumbnailUrl(row.exercise)" :src="thumbnailUrl(row.exercise)" alt="" class="exercise-row__thumb" />
            <div class="exercise-row__info">
              <h3 class="exercise-row__name">{{ $t(`exercises.${row.exercise.id}.name`) }}</h3>
              <p class="exercise-row__target">{{ $t(`exercises.${row.exercise.id}.target`) }}</p>
              <p v-if="hasEquipment(row.exercise)" class="exercise-row__equipment">{{ equipmentLabel(row.exercise) }}</p>
            </div>
            <div class="exercise-row__meta">
              <Badge :variant="getDifficultyTone(row.exercise.library_difficulty)">
                {{ $t(`library.difficulty.${row.exercise.library_difficulty}`) }}
              </Badge>
              <ChevronRight
                class="exercise-row__chevron"
                :class="{ 'exercise-row__chevron--open': mobileExpandedId === row.exercise.id }"
                aria-hidden="true"
              />
            </div>
          </button>
          <ExerciseDetail
            v-if="mobileExpandedId === row.exercise.id"
            class="exercise-row__detail"
            :exercise="row.exercise"
            @select-exercise="(id) => (mobileExpandedId = id)"
          />
        </article>
        </template>
      </TransitionGroup>
    </Card>
  </div>

  <!-- Desktop (>= 900px): Liste als Tabelle + Detail-Panel nebeneinander, wie im Desktop-Mockup.
       exercise-library-desktop markiert main für den Breakout aus der 720px-Lesespalte unten.
       v-if statt nur den tbody leer zu lassen, damit der EmptyState-Block unten die Tabelle (inkl.
       Header-Zeile) ersetzt statt darunter zu erscheinen. -->
  <div v-if="filtered.length > 0" class="desktop-only exercise-library-desktop">
    <p class="desktop__count">{{ $t("library.resultsCount", { count: filtered.length }) }}</p>
    <div class="desktop__layout">
      <Card class="desktop__table-wrap">
        <table class="desktop__table">
          <thead>
            <tr>
              <th></th>
              <th>{{ $t("library.tableHeaders.exercise") }}</th>
              <th>{{ $t("library.detail.primaryMuscles") }}</th>
              <th>{{ $t("library.tableHeaders.difficulty") }}</th>
              <th>{{ $t("library.tableHeaders.equipment") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="exercise in filtered"
              :key="exercise.id"
              class="desktop__row"
              :class="{ 'desktop__row--active': desktopSelectedId === exercise.id }"
              @click="desktopSelectedId = exercise.id"
            >
              <td><img v-if="thumbnailUrl(exercise)" :src="thumbnailUrl(exercise)" alt="" class="exercise-row__thumb" /></td>
              <td>{{ $t(`exercises.${exercise.id}.name`) }}</td>
              <td>{{ $t(`exercises.${exercise.id}.target`) }}</td>
              <td>
                <Badge :variant="getDifficultyTone(exercise.library_difficulty)">
                  {{ $t(`library.difficulty.${exercise.library_difficulty}`) }}
                </Badge>
              </td>
              <td>{{ equipmentLabel(exercise) }}</td>
            </tr>
          </tbody>
        </table>
      </Card>
      <ExerciseDetail
        v-if="desktopSelected"
        class="desktop__detail"
        layout="cards"
        :exercise="desktopSelected"
        @select-exercise="(id) => (desktopSelectedId = id)"
      />
    </div>
  </div>

  <Transition name="fade">
    <EmptyState
      v-if="filtered.length === 0"
      :icon="Search"
      :title="$t('library.empty.title')"
      :action-label="hasActiveFilters ? $t('library.empty.reset') : null"
      @action="resetFilters"
    />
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

.filters__row {
  display: flex;
  gap: var(--space-2);
  overflow-x: auto;
  scroll-snap-type: x proximity;
  padding-bottom: 2px;
}

.tab__icon {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

/* Spec §4.4: Zeile 1 - Suche (mit Search-Prefix + X-Clear) + kompakter Filter-Button, nicht
   horizontal scrollbar wie die Chip-Zeilen. */
.filters__row--search {
  align-items: center;
  overflow: visible;
}

.filters__search-field {
  position: relative;
  flex: 1;
  min-width: 0;
}

.filters__search-icon {
  position: absolute;
  top: 50%;
  left: var(--space-2);
  transform: translateY(-50%);
  width: 16px;
  height: 16px;
  color: var(--color-text-muted);
  pointer-events: none;
}

.filters__search-input {
  padding-left: calc(var(--space-2) * 2 + 16px);
}

.filters__search-input--clearable {
  padding-right: calc(var(--space-2) * 2 + 16px);
}

.filters__search-clear {
  position: absolute;
  top: 50%;
  right: var(--space-1);
  transform: translateY(-50%);
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: none;
  border-radius: var(--radius-pill);
  color: var(--color-text-muted);
}

.filters__search-clear svg {
  width: 16px;
  height: 16px;
}

.filters__filter-btn {
  flex-shrink: 0;
  gap: var(--space-1);
}

.filters__filter-count {
  padding: 0 var(--space-1);
}

.mobile-only {
  display: block;
}

.desktop-only {
  display: none;
}

@media (min-width: 900px) {
  .mobile-only {
    display: none;
  }

  .desktop-only {
    display: block;
  }
}

.list {
  display: flex;
  flex-direction: column;
  overflow: hidden;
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
  width: 100%;
  padding: var(--space-3);
  border: none;
  background: none;
  font: inherit;
  color: inherit;
  text-align: left;
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.exercise-row__thumb {
  flex: none;
  width: 48px;
  height: 48px;
  object-fit: cover;
  border-radius: var(--radius);
  background: var(--color-surface);
}

.exercise-row__info {
  min-width: 0;
  flex: 1;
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

.exercise-row__equipment {
  margin: 2px 0 0;
  font-size: var(--font-size-xs);
  color: var(--color-text-muted);
}

.exercise-row__meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: var(--space-2);
  flex: none;
  color: var(--color-text-muted);
}

.exercise-row__chevron {
  width: 18px;
  height: 18px;
  transition: transform 150ms ease-out;
}

.exercise-row__chevron--open {
  transform: rotate(90deg);
}

.exercise-row__detail {
  padding: 0 var(--space-3) var(--space-3);
}

.desktop__count {
  margin: 0 0 var(--space-3);
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
}

.desktop__layout {
  display: grid;
  grid-template-columns: 1fr minmax(420px, 1fr);
  gap: var(--space-4);
  align-items: start;
}

.desktop__table-wrap {
  min-width: 0;
  overflow-x: auto;
}

.desktop__table {
  width: 100%;
  border-collapse: collapse;
}

.desktop__table th {
  text-align: left;
  padding: var(--space-2) var(--space-3);
  font-size: var(--font-size-xs);
  color: var(--color-text-muted);
  border-bottom: 1px solid var(--color-border);
}

.desktop__table td {
  padding: var(--space-2) var(--space-3);
  border-bottom: 1px solid var(--color-border);
  font-size: var(--font-size-sm);
}

.desktop__row {
  cursor: pointer;
}

.desktop__row:hover {
  background: var(--color-surface);
}

.desktop__row--active {
  background: var(--color-surface);
}

.desktop__detail {
  position: sticky;
  top: calc(var(--space-4) + 64px);
  padding: var(--space-4);
  min-width: 0;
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

<!-- Unscoped, bewusst global: main's 720px-Lesespalten-Padding (base.css) passt für die übrigen
     (Prosa-)Views, aber nicht für dieses Tabelle+Detail-Panel-Layout. :has() beschränkt die Wirkung
     strikt auf die Zeit, in der diese Desktop-Ansicht im DOM ist. -->
<style>
@media (min-width: 900px) {
  main:has(.exercise-library-desktop) {
    padding-left: calc(var(--sidebar-width) + var(--space-4));
    padding-right: var(--space-4);
  }
}
</style>
