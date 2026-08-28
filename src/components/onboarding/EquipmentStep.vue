<script setup>
import { reactive, ref } from "vue";

const props = defineProps({ modelValue: { type: Object, required: true } });
const emit = defineEmits(["update:modelValue", "finish"]);

const form = reactive({
  dumbbells: { available: true, adjustable: true, minimum_kg_each: 2, maximum_kg_each: 30, increment_kg: 1 },
  bench: { available: true },
  pullup_bar: { available: true },
  resistance_bands: { available: false },
  weighted_vest: { available: false },
  backpack_loading: { available: false },
  ...props.modelValue,
});

// Mockup-Brief 2026-08-28, Batch 12 Punkt 2: Ausrüstung als Mehrfachauswahl-Chips statt Checkboxen
// (Mockup Seite 2), gleiches Chip-Muster wie ExerciseLibraryView.vue. Reine Anzeige-/Interaktions-
// Umstellung, die Felder/Werte selbst (form.<key>.available) bleiben unverändert.
const EQUIPMENT_ITEMS = [
  { key: "dumbbells", labelKey: "dumbbellsAvailable" },
  { key: "bench", labelKey: "bench" },
  { key: "pullup_bar", labelKey: "pullupBar" },
  { key: "resistance_bands", labelKey: "resistanceBands" },
  { key: "weighted_vest", labelKey: "weightedVest" },
  { key: "backpack_loading", labelKey: "backpackLoading" },
];

function toggle(key) {
  form[key].available = !form[key].available;
}

// Mockup-Brief 2026-08-28, Batch 12 Punkt 3: EIN Toggle ("Erinnerungen aktivieren"), verdrahtet auf
// den bestehenden settingsStore.notificationsEnabled-Boolean. Keine drei Uhrzeit-Toggles (§
// Batch-12-Recherche: dafür existiert keine Scheduling-Logik, das wäre neue Feature-Arbeit).
// Permission-Request-Logik identisch zu MoreView.vue#toggleNotifications, hier lokal gehalten -
// der eigentliche settingsStore.save() passiert zentral in OnboardingView.vue#finish (Store-Aufrufe
// bleiben in der View, EquipmentStep bleibt reine Formular-Komponente wie ProfileStep/SafetyCheckStep).
const notificationPermission = ref(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
const notificationsEnabled = ref(false);

async function toggleNotifications(event) {
  const enabled = event.target.checked;
  if (enabled && notificationPermission.value !== "granted") {
    notificationPermission.value = await Notification.requestPermission();
    if (notificationPermission.value !== "granted") {
      event.target.checked = false;
      return;
    }
  }
  notificationsEnabled.value = enabled;
}

function submit() {
  emit("update:modelValue", { ...form });
  emit("finish", { notificationsEnabled: notificationsEnabled.value });
}
</script>

<template>
  <h1>{{ $t("onboarding.equipment.title") }}</h1>
  <form class="form" @submit.prevent="submit">
    <div class="chip-row">
      <button
        v-for="item in EQUIPMENT_ITEMS"
        :key="item.key"
        type="button"
        class="chip"
        :class="{ 'chip--active': form[item.key].available }"
        :aria-pressed="form[item.key].available"
        @click="toggle(item.key)"
      >
        {{ $t(`onboarding.equipment.${item.labelKey}`) }}
      </button>
    </div>

    <template v-if="form.dumbbells.available">
      <label class="checkbox indent">
        <input v-model="form.dumbbells.adjustable" name="dumbbells_adjustable" type="checkbox" />
        {{ $t("onboarding.equipment.dumbbellsAdjustable") }}
      </label>
      <label class="indent">
        {{ $t("onboarding.equipment.dumbbellsMin") }}
        <input v-model.number="form.dumbbells.minimum_kg_each" name="dumbbells_min" type="number" min="0" step="0.5" />
      </label>
      <label class="indent">
        {{ $t("onboarding.equipment.dumbbellsMax") }}
        <input v-model.number="form.dumbbells.maximum_kg_each" name="dumbbells_max" type="number" min="0" step="0.5" />
      </label>
      <label class="indent">
        {{ $t("onboarding.equipment.dumbbellsIncrement") }}
        <input v-model.number="form.dumbbells.increment_kg" name="dumbbells_increment" type="number" min="0.5" step="0.5" />
      </label>
    </template>

    <label v-if="notificationPermission !== 'unsupported'" class="checkbox">
      <input
        type="checkbox"
        name="notifications_enabled"
        :checked="notificationsEnabled"
        @change="toggleNotifications"
      />
      {{ $t("onboarding.equipment.notificationsEnabled") }}
    </label>
    <p v-if="notificationPermission === 'denied'" class="hint">{{ $t("more.settings.notificationsDenied") }}</p>

    <button type="submit" class="btn">{{ $t("common.finish") }}</button>
  </form>
</template>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

label {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  font-size: 0.9rem;
  color: var(--color-text-muted);
}

.checkbox {
  flex-direction: row;
  align-items: center;
  gap: var(--space-2);
}

.indent {
  margin-left: var(--space-6);
}

.hint {
  font-size: 0.85rem;
  color: var(--color-text-muted);
  margin: 0;
}

input[type="number"] {
  padding: var(--space-2);
  border-radius: var(--radius);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
}

.btn {
  margin-top: var(--space-4);
}

/* Mockup Seite 2: Mehrfachauswahl-Chips, gleiches Muster wie .chip in ExerciseLibraryView.vue. */
.chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.chip {
  padding: var(--space-1) var(--space-3);
  border-radius: var(--radius-pill);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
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
</style>
