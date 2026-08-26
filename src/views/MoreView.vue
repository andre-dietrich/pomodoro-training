<script setup>
import { reactive, ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { getAll, put } from "../db/index.js";
import { useProfileStore } from "../stores/profile.js";
import { useSettingsStore } from "../stores/settings.js";
import { bmi } from "../domain/metrics.js";
import { toLocalDateString } from "../domain/date.js";
import { exportSetLogsToCSV, exportSetLogsToMarkdown, exportToJSON } from "../domain/export.js";
import { getTheme, setTheme } from "../theme.js";

const { locale } = useI18n();
const profileStore = useProfileStore();
const settingsStore = useSettingsStore();
const measurements = ref([]);
const saved = ref(false);
const theme = ref(getTheme());
const notificationPermission = ref(
  typeof Notification === "undefined" ? "unsupported" : Notification.permission,
);

const form = reactive({
  date: toLocalDateString(new Date()),
  body_mass_kg: null,
  body_fat_percent: null,
  water_percent: null,
  waist_cm: null,
  chest_cm: null,
  upper_arm_cm: null,
  thigh_cm: null,
});

const currentBmi = computed(() => {
  const heightCm = profileStore.data?.height_cm;
  if (!heightCm || !form.body_mass_kg) return null;
  return bmi(form.body_mass_kg, heightCm).toFixed(1);
});

const recentMeasurements = computed(() =>
  [...measurements.value].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5),
);

onMounted(async () => {
  await profileStore.load();
  await settingsStore.load();
  measurements.value = await getAll("bodyMeasurements");
});

async function save() {
  const record = { ...form };
  await put("bodyMeasurements", record);
  measurements.value = measurements.value.filter((m) => m.date !== record.date);
  measurements.value.push(record);
  saved.value = true;
}

function setLocale(newLocale) {
  locale.value = newLocale;
  localStorage.setItem("microstrength.locale", newLocale);
}

function changeTheme(newTheme) {
  theme.value = newTheme;
  setTheme(newTheme);
}

async function toggleNotifications(event) {
  const enabled = event.target.checked;

  if (enabled && notificationPermission.value !== "granted") {
    notificationPermission.value = await Notification.requestPermission();
    if (notificationPermission.value !== "granted") {
      event.target.checked = false;
      return;
    }
  }

  await settingsStore.save({ ...settingsStore.data, notificationsEnabled: enabled });
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

async function exportAs(format) {
  const setLogs = await getAll("setLogs");

  if (format === "csv") {
    downloadFile("microstrength-export.csv", exportSetLogsToCSV(setLogs), "text/csv");
  } else if (format === "md") {
    downloadFile("microstrength-export.md", exportSetLogsToMarkdown(setLogs), "text/markdown");
  } else {
    const [sessions, bodyMeasurements, benchmarks, recoveryLogs, equipment] = await Promise.all([
      getAll("sessions"),
      getAll("bodyMeasurements"),
      getAll("benchmarks"),
      getAll("recoveryLogs"),
      getAll("equipment"),
    ]);
    const bundle = {
      profile: profileStore.data,
      equipment: equipment[0] ?? null,
      sessions,
      setLogs,
      bodyMeasurements,
      benchmarks,
      recoveryLogs,
    };
    downloadFile("microstrength-export.json", exportToJSON(bundle), "application/json");
  }
}
</script>

<template>
  <h1>{{ $t("nav.more") }}</h1>

  <section>
    <h2>{{ $t("more.bodyData.title") }}</h2>
    <form class="form" @submit.prevent="save">
      <label>
        {{ $t("more.bodyData.date") }}
        <input v-model="form.date" name="body_date" type="date" required />
      </label>
      <label>
        {{ $t("more.bodyData.bodyMass") }}
        <input v-model.number="form.body_mass_kg" name="body_mass_kg" type="number" step="0.1" min="20" required />
      </label>
      <label>
        {{ $t("more.bodyData.bodyFat") }}
        <input v-model.number="form.body_fat_percent" name="body_fat_percent" type="number" step="0.1" min="0" max="80" />
      </label>
      <label>
        {{ $t("more.bodyData.water") }}
        <input v-model.number="form.water_percent" name="water_percent" type="number" step="0.1" min="0" max="80" />
      </label>
      <label>
        {{ $t("more.bodyData.waist") }}
        <input v-model.number="form.waist_cm" name="waist_cm" type="number" step="0.5" min="0" />
      </label>
      <label>
        {{ $t("more.bodyData.chest") }}
        <input v-model.number="form.chest_cm" name="chest_cm" type="number" step="0.5" min="0" />
      </label>
      <label>
        {{ $t("more.bodyData.upperArm") }}
        <input v-model.number="form.upper_arm_cm" name="upper_arm_cm" type="number" step="0.5" min="0" />
      </label>
      <label>
        {{ $t("more.bodyData.thigh") }}
        <input v-model.number="form.thigh_cm" name="thigh_cm" type="number" step="0.5" min="0" />
      </label>

      <p v-if="currentBmi">{{ $t("more.bodyData.currentBmi", { value: currentBmi }) }}</p>

      <button type="submit" class="btn">{{ $t("more.bodyData.save") }}</button>
      <p v-if="saved" class="saved">{{ $t("more.bodyData.saved") }}</p>
    </form>

    <template v-if="recentMeasurements.length > 0">
      <h3>{{ $t("more.bodyData.recentTitle") }}</h3>
      <ul>
        <li v-for="m in recentMeasurements" :key="m.date">
          {{ m.date }}: {{ m.body_mass_kg }} kg
        </li>
      </ul>
    </template>
  </section>

  <section>
    <h2>{{ $t("more.settings.title") }}</h2>
    <label class="inline">
      {{ $t("more.settings.language") }}
      <select :value="locale" name="locale" @change="setLocale($event.target.value)">
        <option value="de">Deutsch</option>
        <option value="en">English</option>
      </select>
    </label>

    <label class="inline">
      {{ $t("more.settings.theme") }}
      <select :value="theme" name="theme" @change="changeTheme($event.target.value)">
        <option value="system">{{ $t("more.settings.themeSystem") }}</option>
        <option value="light">{{ $t("more.settings.themeLight") }}</option>
        <option value="dark">{{ $t("more.settings.themeDark") }}</option>
      </select>
    </label>

    <label v-if="notificationPermission !== 'unsupported'" class="inline">
      <input
        type="checkbox"
        name="notifications_enabled"
        :checked="settingsStore.data?.notificationsEnabled === true"
        @change="toggleNotifications"
      />
      {{ $t("more.settings.notifications") }}
    </label>
    <p v-else class="hint">{{ $t("more.settings.notificationsUnsupported") }}</p>
    <p v-if="notificationPermission === 'denied'" class="hint">
      {{ $t("more.settings.notificationsDenied") }}
    </p>
  </section>

  <section>
    <h2>{{ $t("more.export.title") }}</h2>
    <div class="export-buttons">
      <button type="button" class="btn" @click="exportAs('csv')">{{ $t("more.export.csv") }}</button>
      <button type="button" class="btn" @click="exportAs('md')">{{ $t("more.export.markdown") }}</button>
      <button type="button" class="btn" @click="exportAs('json')">{{ $t("more.export.json") }}</button>
    </div>
  </section>
</template>

<style scoped>
section {
  margin-bottom: var(--space-6);
}

.inline {
  flex-direction: row !important;
  align-items: center;
  gap: var(--space-2) !important;
  margin-bottom: var(--space-3);
}

.hint {
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

.export-buttons {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  max-width: 320px;
}

select {
  padding: var(--space-2);
  border-radius: var(--radius);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
}

.form {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  max-width: 320px;
}

label {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  font-size: 0.9rem;
  color: var(--color-text-muted);
}

input {
  padding: var(--space-2);
  border-radius: var(--radius);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 1rem;
}

.saved {
  color: var(--color-success);
}
</style>
