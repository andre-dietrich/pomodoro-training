<script setup>
import { ref, watch, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import FullCalendar from "@fullcalendar/vue3";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import deLocale from "@fullcalendar/core/locales/de";
import { useEquipmentStore } from "../stores/equipment.js";
import { getAll, put } from "../db/index.js";
import { buildWeekEvents, getDailyAdherenceMap } from "../domain/calendar.js";
import { startOfWeek, toLocalDateString } from "../domain/date.js";
import AdherenceHeatmap from "../components/calendar/AdherenceHeatmap.vue";
import LoadingSpinner from "../components/LoadingSpinner.vue";

const { t, locale } = useI18n();
const router = useRouter();
const equipmentStore = useEquipmentStore();
const loading = ref(true);
const heatmapDays = ref([]);

function exerciseName(id) {
  return t(`exercises.${id}.name`);
}

function toFullCalendarEvents(events) {
  return events.map((e) => ({
    id: e.id,
    title: exerciseName(e.exercise_id),
    start: `${e.date}T${e.time}:00`,
    backgroundColor: e.completed ? "var(--color-success)" : "var(--color-accent)",
    borderColor: e.completed ? "var(--color-success)" : "var(--color-accent)",
    extendedProps: { exercise_id: e.exercise_id, date: e.date },
  }));
}

const calendarOptions = ref({
  plugins: [timeGridPlugin, interactionPlugin],
  initialView: "timeGridWeek",
  headerToolbar: { left: "prev,next today", center: "title", right: "" },
  editable: true,
  eventStartEditable: true,
  eventDurationEditable: false,
  slotMinTime: "06:00:00",
  slotMaxTime: "22:00:00",
  height: "auto",
  locale: locale.value === "de" ? deLocale : "en",
  events: [],
  eventDrop: onEventDrop,
  eventClick: onEventClick,
});

// Follow the app-wide language switch (MoreView.vue) instead of a separate calendar setting.
watch(locale, (newLocale) => {
  calendarOptions.value.locale = newLocale === "de" ? deLocale : "en";
});

async function loadWeek() {
  const sessions = await getAll("sessions");
  const overrides = await getAll("scheduleOverrides");
  const weekStart = startOfWeek(new Date());

  const events = buildWeekEvents({
    weekStart,
    equipment: equipmentStore.data,
    overrides,
    sessions,
  });

  calendarOptions.value = { ...calendarOptions.value, events: toFullCalendarEvents(events) };

  heatmapDays.value = getDailyAdherenceMap(sessions, equipmentStore.data, {
    fromDate: new Date(new Date().setDate(new Date().getDate() - 27)),
    toDate: new Date(),
  });
}

async function onEventDrop(info) {
  const originalDate = info.event.extendedProps.date;
  const newDate = toLocalDateString(info.event.start);

  if (newDate !== originalDate) {
    info.revert();
    window.alert(t("calendar.crossDayNotSupported"));
    return;
  }

  const exerciseId = info.event.extendedProps.exercise_id;
  const newTime = info.event.start.toTimeString().slice(0, 5);

  await put("scheduleOverrides", {
    id: `${originalDate}_${exerciseId}`,
    date: originalDate,
    exercise_id: exerciseId,
    time: newTime,
  });

  await loadWeek();
}

function onEventClick(info) {
  router.push({ path: "/training", query: { exercise: info.event.extendedProps.exercise_id } });
}

onMounted(async () => {
  try {
    await equipmentStore.load();
    await loadWeek();
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <h1>{{ $t("nav.calendar") }}</h1>

  <LoadingSpinner v-if="loading" />

  <template v-if="!loading">
    <div class="calendar-wrap">
      <FullCalendar :options="calendarOptions" />
    </div>

    <h2>{{ $t("calendar.adherenceTitle") }}</h2>
    <AdherenceHeatmap :days="heatmapDays" />
  </template>
</template>

<style scoped>
:deep(.fc-toolbar-title) {
  font-size: var(--font-size-xl);
  font-weight: var(--font-weight-semibold);
}

/* FullCalendar hardcodes its own light-theme colors on --fc-* custom properties. Rebind the
   ones that paint the grid (day-header row, time-axis background, cell borders) to the app's
   own tokens so they follow tokens.css's dark-mode media query automatically instead of
   staying white in dark mode. Text itself already inherits var(--color-text) since FullCalendar
   sets no color on those cells, so no separate text-color override is needed.
   Scoped via .calendar-wrap rather than :deep(.fc) directly: FullCalendar's root .fc div gets
   the scope attribute itself (as a fallthrough attr), it's never a *descendant* of it, so
   `:deep(.fc)` alone never matches. */
.calendar-wrap :deep(.fc) {
  --fc-page-bg-color: var(--color-surface);
  --fc-border-color: var(--color-border);
}
</style>
