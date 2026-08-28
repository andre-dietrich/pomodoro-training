<script setup>
import { reactive, ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { getAll, put } from "../db/index.js";
import { useProfileStore } from "../stores/profile.js";
import { useSettingsStore } from "../stores/settings.js";
import { bmi } from "../domain/metrics.js";
import { toLocalDateString, startOfWeek } from "../domain/date.js";
import { exportSetLogsToCSV, exportSetLogsToMarkdown, exportToJSON } from "../domain/export.js";
import { getTheme, setTheme } from "../theme.js";
import { EXERCISES } from "../data/exercises.js";
import { calculateXpEvents, getLevelForXp } from "../domain/gamification.js";
import { evaluateExercise, progressionPercent } from "../domain/progression.js";
import { groupSetLogsIntoExposures } from "../domain/loadRecommendation.js";
import { getDayType, getTargetForExercise } from "../domain/planGenerator.js";
import LevelBadge from "../components/gamification/LevelBadge.vue";

const { locale } = useI18n();
const profileStore = useProfileStore();
const settingsStore = useSettingsStore();
const measurements = ref([]);
const saved = ref(false);
const theme = ref(getTheme());
const notificationPermission = ref(
  typeof Notification === "undefined" ? "unsupported" : Notification.permission,
);
const totalXp = ref(0);
const levelInfo = ref(getLevelForXp(0));
const goalExercises = ref([]);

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
  await loadGamification();
  await loadGoals();
});

// Mockup-Brief 2026-08-28, Batch 9: "Ziele"-Sektion - reiner Wrapper um evaluateExercise (§28),
// keine neue Persistenz. Übungsauswahl (Developer-Entscheidung laut Umsetzungsplan): die bis zu 3
// zuletzt trainierten Übungen mit vorhandener Historie, sonst hat "nächste Laststeigerung" noch
// keine Datenbasis.
// ponytail: rechnet ohne Deload-Ausschluss (anders als TrainingView.vue), da diese Übersichtskarte
// nur zur Motivation dient, nicht die tatsächliche Lastempfehlung steuert - Upgrade bei Bedarf:
// gleiche recoveryLogs/sessions-Filterung wie in TrainingView.vue übernehmen.
async function loadGoals() {
  const setLogs = await getAll("setLogs");
  const dayType = getDayType(new Date()) ?? "A";

  const logsByExercise = new Map();
  for (const log of setLogs) {
    if (!logsByExercise.has(log.exercise_id)) logsByExercise.set(log.exercise_id, []);
    logsByExercise.get(log.exercise_id).push(log);
  }

  goalExercises.value = [...logsByExercise.entries()]
    .map(([exerciseId, logs]) => ({
      exercise: EXERCISES.find((e) => e.id === exerciseId),
      logs,
      lastTimestamp: logs.reduce((max, l) => (l.timestamp > max ? l.timestamp : max), ""),
    }))
    .filter((entry) => entry.exercise)
    .sort((a, b) => b.lastTimestamp.localeCompare(a.lastTimestamp))
    .slice(0, 3)
    .map(({ exercise, logs }) => {
      const target = getTargetForExercise(exercise, dayType);
      const rules = { lowerReps: target.repRange[0], upperReps: target.repRange[1], targetRir: target.rirRange[0] };
      const evaluation = evaluateExercise(groupSetLogsIntoExposures(logs), rules);
      return { id: exercise.id, percent: progressionPercent(evaluation) };
    });
}

function goalStatusKey(goal) {
  if (goal.percent === 100) return "more.goals.statusReady";
  if (goal.percent === 50) return "more.goals.statusPending";
  return "more.goals.statusTraining";
}

// Mockup-Brief 2026-08-28, "Batch 3: Umsetzungsplan" Punkt 1/5: calculateXpEvents liefert nur die
// aktuell zutreffenden Events, Persistenz/Dedup gegen bereits vergebene XP ist laut Domain-Doku
// Aufgabe dieser aufrufenden Seite (analog zum bestehenden PR-Diff-Muster).
// ponytail: eine gemeinsame kalenderwöchentliche Sperre je (type, exercise_id) für alle Event-Typen
// statt je Typ eine exakt passende Regel (z.B. "pro Exposition" bei PROGRESSION_CONFIRMED) - einfach
// und konservativ genug (Expositionen liegen in diesem Programm ohnehin Tage auseinander). Upgrade:
// pro Event-Typ eigene Dedup-Regel, falls das je feiner justiert werden muss.
async function loadGamification() {
  const now = new Date();
  const [setLogs, benchmarks, xpEvents] = await Promise.all([
    getAll("setLogs"),
    getAll("benchmarks"),
    getAll("xpEvents"),
  ]);

  const candidates = calculateXpEvents({ setLogs, exercises: EXERCISES, benchmarks, now });
  const currentPeriod = toLocalDateString(startOfWeek(now));
  const awardedThisPeriod = new Set(
    xpEvents
      .filter((event) => toLocalDateString(startOfWeek(new Date(event.date))) === currentPeriod)
      .map((event) => `${event.type}:${event.exercise_id ?? ""}`),
  );

  for (const candidate of candidates) {
    const key = `${candidate.type}:${candidate.exercise_id ?? ""}`;
    if (awardedThisPeriod.has(key)) continue;

    const record = { id: crypto.randomUUID(), date: toLocalDateString(now), ...candidate };
    await put("xpEvents", record);
    xpEvents.push(record);
    awardedThisPeriod.add(key);
  }

  totalXp.value = xpEvents.reduce((sum, event) => sum + event.xp, 0);
  levelInfo.value = getLevelForXp(totalXp.value);
}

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

  <section class="level-section card">
    <h2 class="section-title">
      <svg class="section-title__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M3 8l3.5 3L12 5l5.5 6L21 8l-2 10H5L3 8z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      {{ $t("gamification.levelTitle") }}
    </h2>
    <LevelBadge
      :level="levelInfo.level"
      :xp-into-level="levelInfo.xpIntoLevel"
      :xp-for-next-level="levelInfo.xpForNextLevel"
    />
    <p class="metric-value">{{ $t("gamification.levelSummary", { level: levelInfo.level, xp: totalXp }) }}</p>
  </section>

  <section v-if="goalExercises.length > 0" class="goals-section card">
    <h2 class="section-title">
      <svg class="section-title__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="1.5" />
        <circle cx="12" cy="12" r="4" stroke="currentColor" stroke-width="1.5" />
        <circle cx="12" cy="12" r="1" fill="currentColor" />
      </svg>
      {{ $t("more.goals.title") }}
    </h2>
    <div v-for="goal in goalExercises" :key="goal.id" class="goal-card">
      <p class="goal-card__name">{{ $t(`exercises.${goal.id}.name`) }}</p>
      <div
        class="goal-card__track"
        role="progressbar"
        :aria-valuenow="goal.percent"
        aria-valuemin="0"
        aria-valuemax="100"
      >
        <div class="goal-card__fill" :style="{ width: `${goal.percent}%` }" />
      </div>
      <p class="goal-card__label">{{ $t(goalStatusKey(goal)) }}</p>
    </div>
  </section>

  <section class="card">
    <h2 class="section-title">
      <svg class="section-title__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M4 19h16M8 19V9m4 10V5m4 14v-7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      {{ $t("more.bodyData.title") }}
    </h2>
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

  <section class="card">
    <h2 class="section-title">
      <svg class="section-title__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.5" />
        <path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
      </svg>
      {{ $t("more.settings.title") }}
    </h2>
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

  <section class="card">
    <h2 class="section-title">
      <svg class="section-title__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 3v12m0 0l-4-4m4 4l4-4M4 19h16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      {{ $t("more.export.title") }}
    </h2>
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

/* Batch 13 (catchier): Sections bekommen zusätzlich .card im Template (gleiches Muster wie
   TodayView.vue) - hier nur das Padding, das .card selbst bewusst nicht mitbringt (siehe
   base.css-Kommentar bei .card). */
section.card {
  padding: var(--space-4);
}

.level-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
  text-align: center;
}

.goals-section {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.goal-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.goal-card__name {
  margin: 0;
  font-weight: var(--font-weight-medium);
}

.goal-card__track {
  width: 100%;
  height: 8px;
  border-radius: var(--radius-pill);
  background: var(--color-border);
  overflow: hidden;
}

.goal-card__fill {
  height: 100%;
  border-radius: var(--radius-pill);
  background: var(--color-accent-vivid);
}

.goal-card__label {
  margin: 0;
  font-size: 0.85rem;
  color: var(--color-text-muted);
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
