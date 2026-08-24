<script setup>
import { ref, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import FullCalendar from "@fullcalendar/vue3";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import { useEquipmentStore } from "../stores/equipment.js";
import { getAll, put } from "../db/index.js";
import { buildWeekEvents, getDailyAdherenceMap } from "../domain/calendar.js";
import { startOfWeek, toLocalDateString } from "../domain/date.js";
import AdherenceHeatmap from "../components/calendar/AdherenceHeatmap.vue";

const { t } = useI18n();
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
  events: [],
  eventDrop: onEventDrop,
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

onMounted(async () => {
  await equipmentStore.load();
  await loadWeek();
  loading.value = false;
});
</script>

<template>
  <h1>{{ $t("nav.calendar") }}</h1>

  <template v-if="!loading">
    <FullCalendar :options="calendarOptions" />

    <h2>{{ $t("calendar.adherenceTitle") }}</h2>
    <AdherenceHeatmap :days="heatmapDays" />
  </template>
</template>
