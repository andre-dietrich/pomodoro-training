<script setup>
import { ref, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { EXERCISES } from "../../data/exercises.js";
import { getEquipmentTags, getBodyRegion, getDifficultyTone, getSimilarExercises } from "../../data/exerciseFilters.js";
import ExerciseGuide from "../ExerciseGuide.vue";
import { defaultVariation } from "../../data/exercisePoses.js";
import { getMuscleGroupImageUrl } from "../../assets/muscleGroupImages.js";
import { useProfileStore } from "../../stores/profile.js";
import { useFavoritesStore } from "../../stores/favorites.js";
import { useExerciseAvailabilityStore } from "../../stores/exerciseAvailability.js";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Bookmark } from "@lucide/vue";

// Erwartet, dass profileStore/favoritesStore/exerciseAvailabilityStore bereits von der
// aufrufenden View geladen wurden (ExerciseLibraryView.vue lädt sie einmal in onMounted) - keine
// eigene load()-Aufrufe hier, um wiederholte IndexedDB-Reads bei jedem Auf-/Zuklappen zu vermeiden.
// layout "tabs" (mobile, aufgeklappte Zeile): ein Tab-Umschalter, ein Panel. layout "cards"
// (Desktop-Detail-Panel, Nutzer-Wunsch 2026-08-28): alle vier Abschnitte gleichzeitig als eigene
// kleine Karten, kein Tab-Umschalter.
const props = defineProps({
  exercise: { type: Object, required: true },
  layout: { type: String, default: "tabs" },
});
const emit = defineEmits(["select-exercise"]);

const { t } = useI18n();
const profileStore = useProfileStore();
const favoritesStore = useFavoritesStore();
const availabilityStore = useExerciseAvailabilityStore();

const TABS = ["overview", "execution", "variations", "muscleGroups"];
const REASONS = ["no_equipment", "injury", "dislike", "other"];
// cards-Layout (Desktop): Ausführung (Schritte-Liste) und Muskelgruppen (Bild) brauchen die volle
// Breite, Übersicht/Variationen sind kurz genug für eine 2-Spalten-Zeile (Nutzer-Wunsch 2026-08-28).
const FULL_WIDTH_TABS = new Set(["execution", "muscleGroups"]);

const activeTab = ref("overview");
const variationId = ref(null);
const variation = computed(() =>
  props.exercise.variations.find(v => v.id === variationId.value) ?? defaultVariation(props.exercise)
);
const showSimilar = ref(false);
const editingAvailability = ref(false);
const reason = ref("");
const note = ref("");

watch(
  () => props.exercise.id,
  () => {
    activeTab.value = "overview";
    variationId.value = null;
    showSimilar.value = false;
    editingAvailability.value = false;
  },
);

const sex = computed(() => profileStore.data?.sex_for_reference_data);
const region = computed(() => getBodyRegion(props.exercise));
const muscleGroupImageUrl = computed(() => getMuscleGroupImageUrl(region.value, sex.value));

const isFavorite = computed(() => favoritesStore.ids.has(props.exercise.id));
const excludedInfo = computed(() => availabilityStore.excluded.get(props.exercise.id) ?? null);
const isExcluded = computed(() => excludedInfo.value != null);

const primaryMuscleLabels = computed(() =>
  props.exercise.primary_muscles.map((muscle) => t(`library.muscles.${muscle}`)).join(" · "),
);
const secondaryMuscleLabels = computed(() =>
  props.exercise.secondary_muscles.map((muscle) => t(`library.muscles.${muscle}`)).join(" · "),
);
const equipmentLabels = computed(() =>
  getEquipmentTags(props.exercise)
    .map((tag) => t(`library.equipment.${tag}`))
    .join(", "),
);

const similarExercises = computed(() => getSimilarExercises(props.exercise, EXERCISES));

// cards-Layout: alle Tabs gleichzeitig anzeigen statt nur den aktiven.
const visibleTabs = computed(() => (props.layout === "cards" ? TABS : [activeTab.value]));

function toggleFavorite() {
  favoritesStore.toggle(props.exercise.id);
}

function startEditAvailability() {
  reason.value = excludedInfo.value?.reason ?? "";
  note.value = excludedInfo.value?.note ?? "";
  editingAvailability.value = true;
}

function cancelEditAvailability() {
  editingAvailability.value = false;
}

async function confirmExclude() {
  await availabilityStore.exclude(props.exercise.id, { reason: reason.value || null, note: note.value });
  editingAvailability.value = false;
}

async function markAvailable() {
  await availabilityStore.include(props.exercise.id);
  editingAvailability.value = false;
}
</script>

<template>
  <section class="exercise-detail">
    <div class="exercise-detail__hero">
      <ExerciseGuide :exercise="exercise" :variation="variation" :sex="sex" />
      <button
        type="button"
        class="exercise-detail__favorite"
        :class="{ 'exercise-detail__favorite--active': isFavorite }"
        :aria-label="$t(isFavorite ? 'library.unfavorite' : 'library.favorite')"
        :aria-pressed="isFavorite"
        @click="toggleFavorite"
      >
        <Bookmark :fill="isFavorite ? 'currentColor' : 'none'" aria-hidden="true" />
      </button>
    </div>

    <Select v-if="exercise.variations.length > 1" :model-value="variation.id" @update:model-value="variationId = $event">
      <SelectTrigger class="h-auto min-h-11 whitespace-normal" :aria-label="$t('library.detail.tabs.variations')">
        <span class="exercise-detail__variation">{{ $t(variation.nameKey) }}</span>
      </SelectTrigger>
      <SelectContent class="max-w-(--reka-select-trigger-width)">
        <SelectItem v-for="item in exercise.variations" :key="item.id" :value="item.id">
          {{ $t(item.nameKey) }}
        </SelectItem>
      </SelectContent>
    </Select>

    <div class="exercise-detail__badges">
      <Badge :variant="getDifficultyTone(exercise.library_difficulty)">
        {{ $t(`library.difficulty.${exercise.library_difficulty}`) }}
      </Badge>
      <span class="exercise-detail__equipment">{{ equipmentLabels }}</span>
    </div>

    <Tabs v-if="layout === 'tabs'" :model-value="activeTab" @update:model-value="(v) => (activeTab = v)">
      <TabsList variant="pills" class="tabs h-auto">
        <TabsTrigger v-for="tab in TABS" :key="tab" :value="tab">
          {{ $t(`library.detail.tabs.${tab}`) }}
        </TabsTrigger>
      </TabsList>
    </Tabs>

    <!-- layout "cards": visibleTabs listet alle vier Tabs -> jeder wird eine eigene, immer sichtbare
         Karte in einem Grid statt eines Tab-Panels (Nutzer-Wunsch 2026-08-28: Grid statt Tabs/Stapel).
         layout "tabs": visibleTabs enthält nur activeTab -> ein einzelnes Panel wie bisher. -->
    <div class="exercise-detail__cards" :class="{ 'exercise-detail__cards--grid': layout === 'cards' }">
      <div
        v-for="tab in visibleTabs"
        :key="tab"
        class="exercise-detail__section"
        :class="{ card: layout === 'cards', 'exercise-detail__section--full': layout === 'cards' && FULL_WIDTH_TABS.has(tab) }"
      >
        <h3 v-if="layout === 'cards'" class="exercise-detail__section-title">{{ $t(`library.detail.tabs.${tab}`) }}</h3>

        <template v-if="tab === 'overview'">
          <p class="exercise-detail__row">
            <strong>{{ $t("library.detail.primaryMuscles") }}:</strong> {{ primaryMuscleLabels }}
          </p>
          <p v-if="exercise.secondary_muscles.length" class="exercise-detail__row">
            <strong>{{ $t("library.detail.secondaryMuscles") }}:</strong> {{ secondaryMuscleLabels }}
          </p>
          <p v-else class="exercise-detail__row exercise-detail__row--muted">
            {{ $t("library.detail.noSecondaryMuscles") }}
          </p>
        </template>

        <template v-else-if="tab === 'execution'">
          <p class="exercise-detail__row">{{ $t(`exercises.${exercise.id}.startPosition`) }}</p>
          <ol class="exercise-detail__steps">
            <li v-for="step in variation.steps" :key="step.order">{{ $t(step.instructionKey) }}</li>
          </ol>
        </template>

        <template v-else-if="tab === 'variations'">
          <p v-if="exercise.variations.length <= 1" class="exercise-detail__row exercise-detail__row--muted">
            {{ $t("library.detail.noVariations") }}
          </p>
          <ul v-else class="exercise-detail__variations">
            <li v-for="variation in exercise.variations" :key="variation.id">
              <strong v-if="variation.nameKey">{{ $t(variation.nameKey) }}</strong>
              <span v-if="variation.notes" class="exercise-detail__row--muted">{{ $t(variation.notes) }}</span>
            </li>
          </ul>
        </template>

        <template v-else-if="tab === 'muscleGroups'">
          <img
            v-if="muscleGroupImageUrl"
            :src="muscleGroupImageUrl"
            :alt="$t(`library.regions.${region}`)"
            class="exercise-detail__muscle-image"
          />
        </template>
      </div>
    </div>

    <div class="exercise-detail__cards" :class="{ 'exercise-detail__cards--grid': layout === 'cards' }">
      <div class="exercise-detail__availability" :class="{ card: layout === 'cards' }">
        <ToggleGroup
          type="single"
          class="tabs justify-start"
          :model-value="isExcluded ? 'excluded' : 'available'"
          @update:model-value="(v) => (v === 'excluded' ? startEditAvailability() : v === 'available' ? markAvailable() : null)"
        >
          <ToggleGroupItem value="available" variant="chip">{{ $t("library.availability.available") }}</ToggleGroupItem>
          <ToggleGroupItem value="excluded" variant="chip">{{ $t("library.availability.notAvailable") }}</ToggleGroupItem>
        </ToggleGroup>

        <form v-if="editingAvailability" class="exercise-detail__availability-form" @submit.prevent="confirmExclude">
          <label>
            {{ $t("library.availability.reasonLabel") }}
            <Select :model-value="reason" @update:model-value="(v) => (reason = v)">
              <SelectTrigger>
                <SelectValue placeholder="—" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="r in REASONS" :key="r" :value="r">{{ $t(`library.availability.reasons.${r}`) }}</SelectItem>
              </SelectContent>
            </Select>
          </label>
          <label>
            {{ $t("library.availability.noteLabel") }}
            <Input v-model="note" type="text" :placeholder="$t('library.availability.notePlaceholder')" />
          </label>
          <div class="exercise-detail__availability-actions">
            <Button type="submit">{{ $t("common.finish") }}</Button>
            <button type="button" class="exercise-detail__cancel" @click="cancelEditAvailability">
              {{ $t("common.back") }}
            </button>
          </div>
        </form>
        <p v-else-if="isExcluded" class="exercise-detail__row--muted">{{ $t("library.availability.excludedHint") }}</p>
      </div>

      <div class="exercise-detail__similar" :class="{ card: layout === 'cards' }">
        <Toggle :model-value="showSimilar" variant="chip" @update:model-value="(v) => (showSimilar = v)">
          {{ $t("library.similar.show") }}
        </Toggle>
        <div v-if="showSimilar" class="exercise-detail__similar-list">
          <p v-if="similarExercises.length === 0" class="exercise-detail__row--muted">
            {{ $t("library.similar.empty") }}
          </p>
          <button
            v-for="similar in similarExercises"
            :key="similar.id"
            type="button"
            class="exercise-detail__similar-item"
            @click="$emit('select-exercise', similar.id)"
          >
            {{ $t(`exercises.${similar.id}.name`) }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.exercise-detail {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.exercise-detail__hero {
  position: relative;
}

.exercise-detail__favorite {
  position: absolute;
  top: var(--space-2);
  right: var(--space-2);
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
  background: var(--color-bg);
  color: var(--color-text-muted);
}

.exercise-detail__favorite svg {
  width: 18px;
  height: 18px;
}

.exercise-detail__favorite--active {
  color: var(--color-accent);
  border-color: var(--color-accent);
}

.exercise-detail__variation {
  white-space: normal;
  overflow-wrap: anywhere;
}

.exercise-detail__badges {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.exercise-detail__equipment {
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
}

.tabs {
  display: flex;
  gap: var(--space-2);
  overflow-x: auto;
}

/* Nutzer-Wunsch 2026-08-28: Desktop-Karten in einem Grid statt gestapelt - kurze Karten (Übersicht/
   Variationen, Verfügbarkeit/Ähnliche Übungen) sitzen nebeneinander, lange (Ausführung/Muskelgruppen,
   .exercise-detail__section--full) nehmen die volle Breite. "dense" füllt die Lücke neben einer
   vollbreiten Karte mit der nächsten kurzen Karte auf, statt sie leer zu lassen. */
.exercise-detail__cards--grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  grid-auto-flow: dense;
  align-items: start;
  gap: var(--space-3);
}

.exercise-detail__section--full {
  grid-column: 1 / -1;
}

.exercise-detail__section {
  font-size: var(--font-size-sm);
}

.exercise-detail__section.card {
  padding: var(--space-3);
}

.exercise-detail__section-title {
  margin: 0 0 var(--space-2);
}

.exercise-detail__row {
  margin: 0 0 var(--space-2);
}

.exercise-detail__row--muted {
  color: var(--color-text-muted);
}

.exercise-detail__steps,
.exercise-detail__variations {
  margin: 0;
  padding-left: var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.exercise-detail__variations li {
  display: flex;
  flex-direction: column;
}

.exercise-detail__muscle-image {
  display: block;
  max-width: 260px;
  width: 100%;
  height: auto;
  margin: 0 auto;
}

.exercise-detail__availability {
  padding-top: var(--space-2);
  border-top: 1px solid var(--color-border);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.exercise-detail__availability.card {
  padding: var(--space-3);
  border-top: none;
}

.exercise-detail__availability-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  font-size: var(--font-size-sm);
}

.exercise-detail__availability-form label {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  color: var(--color-text-muted);
}

.exercise-detail__availability-form select,
.exercise-detail__availability-form input {
  padding: var(--space-2);
  border-radius: var(--radius);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
}

.exercise-detail__availability-actions {
  display: flex;
  gap: var(--space-2);
}

.exercise-detail__cancel {
  background: none;
  border: none;
  color: var(--color-text-muted);
}

.exercise-detail__similar {
  padding-top: var(--space-2);
  border-top: 1px solid var(--color-border);
}

.exercise-detail__similar.card {
  padding: var(--space-3);
  border-top: none;
}

.exercise-detail__similar-list {
  margin-top: var(--space-2);
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.exercise-detail__similar-item {
  text-align: left;
  padding: var(--space-2);
  border-radius: var(--radius);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
}
</style>
