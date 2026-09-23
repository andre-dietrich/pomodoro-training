<script setup>
import { ref, watch, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import FullCalendar from "@fullcalendar/vue3";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import deLocale from "@fullcalendar/core/locales/de";
import { useEquipmentStore } from "../stores/equipment.js";
import { useTrainingLogStore } from "../stores/trainingLog.js";
import { getAll, put } from "../db/index.js";
import { buildWeekEvents, getDailyAdherenceMap, planForDate } from "../domain/calendar.js";
import { startOfWeek, toLocalDateString } from "../domain/date.js";
import { getDayType } from "../domain/planGenerator.js";
import { getWeeklySetCountsByPattern, WEEKLY_SET_TARGETS } from "../domain/progress.js";
import { getPointsForDate } from "../domain/gamification.js";
import { EXERCISES } from "../data/exercises.js";
import AdherenceHeatmap from "../components/calendar/AdherenceHeatmap.vue";
import BarChart from "../components/charts/BarChart.vue";
import LoadingSpinner from "../components/LoadingSpinner.vue";
import { Button } from "@/components/ui/button";

const { t, locale } = useI18n();
const router = useRouter();
const equipmentStore = useEquipmentStore();
const trainingLog = useTrainingLogStore();
const loading = ref(true);
const heatmapDays = ref([]);
// Mockup-Brief 2026-08-28 Batch 6 Punkt 2a/2b: Wochen-Typ-Leiste + Hard-Sets-Card, additiv nach
// dem bestehenden AdherenceHeatmap-Block.
const weekTypeDays = ref([]);
const hardSetBars = ref([]);

// Batch 11 Punkt 1/2: dayCellContent (month view point badge) and the day-edit modal both need the
// full (not week-scoped) sessions/setLogs/overrides tables - getAll() already returns the whole
// table, buildWeekEvents just filters it down to 7 days internally. Kept as refs (not local consts
// inside loadWeek) so those callbacks can read the latest data without re-fetching per day cell.
const allSessions = ref([]);
const allSetLogs = ref([]);
const allOverrides = ref([]);

const dayModalEl = ref(null);
const dayModalDate = ref(null);
const dayModalBlocks = ref([]); // [{ exercise_id, time }]
const dayModalDateLabel = ref("");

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
  plugins: [dayGridPlugin, timeGridPlugin, interactionPlugin],
  initialView: "timeGridWeek",
  headerToolbar: { left: "prev,next today", center: "title", right: "dayGridMonth,timeGridWeek" },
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
  dateClick: onDateClick,
  dayCellContent,
});

// Follow the app-wide language switch (MoreView.vue) instead of a separate calendar setting.
watch(locale, (newLocale) => {
  calendarOptions.value.locale = newLocale === "de" ? deLocale : "en";
});

async function loadWeek() {
  await trainingLog.load();
  const sessions = trainingLog.sessions;
  const overrides = await getAll("scheduleOverrides");
  const setLogs = trainingLog.setLogs;
  allSessions.value = sessions;
  allOverrides.value = overrides;
  allSetLogs.value = setLogs;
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

  const weekdayFormatter = new Intl.DateTimeFormat(locale.value, { weekday: "short" });
  weekTypeDays.value = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(weekStart);
    date.setDate(date.getDate() + i);
    return { date: toLocalDateString(date), label: weekdayFormatter.format(date), dayType: getDayType(date) };
  });

  hardSetBars.value = getWeeklySetCountsByPattern(setLogs, EXERCISES, weekStart).map(({ pattern, sets }) => {
    const target = WEEKLY_SET_TARGETS[pattern] ?? null;
    return {
      label: t(`calendar.hardSets.patterns.${pattern}`) + (target == null ? " *" : ""),
      value: sets,
      target,
    };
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

// Batch 11 Punkt 1: kleiner Punkt/Badge je Tag in der Monatsansicht, gefüllt in --color-accent bei
// >0 Punkten (getPointsForDate, Batch 4), sonst nur ein neutraler Rahmen-Punkt. dayCellContent ist
// FullCalendars eigener (nicht-Vue-) Renderpfad, daher hier bewusst ein rohes {html} statt Template.
function dayCellContent(arg) {
  const points = getPointsForDate({
    setLogs: allSetLogs.value,
    sessions: allSessions.value,
    exercises: EXERCISES,
    date: arg.date,
  });
  const dotClass = points > 0 ? "calendar-day-dot calendar-day-dot--active" : "calendar-day-dot";
  return { html: `<span class="calendar-day-number">${arg.dayNumberText}</span><span class="${dotClass}"></span>` };
}

// Batch 11 Punkt 2: nur in der Monatsansicht öffnet ein Klick auf einen Tag (Hintergrund, nicht ein
// einzelner Event-Chip - der behält sein bestehendes eventClick-Verhalten) das Editier-Modal.
function onDateClick(info) {
  if (info.view.type !== "dayGridMonth") return;
  openDayModal(info.date);
}

// ponytail: planForDate/generateDayPlan blocks carry no duration field anywhere in the domain model
// (distributeBlocksAcrossWindow only assigns scheduled_time) - the brief's "time + name + duration"
// wishlist item is dropped rather than inventing a fake domain field; time + exercise name only.
function openDayModal(date) {
  dayModalDate.value = toLocalDateString(date);
  dayModalDateLabel.value = new Intl.DateTimeFormat(locale.value, { dateStyle: "full" }).format(date);
  const blocks = planForDate(date, equipmentStore.data, allOverrides.value);
  dayModalBlocks.value = blocks.map((b) => ({ exercise_id: b.exercise_id, time: b.scheduled_time }));
  dayModalEl.value?.showModal();
}

function closeDayModal() {
  dayModalEl.value?.close();
}

// Persistiert über denselben scheduleOverrides-put-Pfad wie das bestehende Drag&Drop (onEventDrop) -
// kein neuer Persistenz-Mechanismus.
async function saveDayModal() {
  for (const block of dayModalBlocks.value) {
    await put("scheduleOverrides", {
      id: `${dayModalDate.value}_${block.exercise_id}`,
      date: dayModalDate.value,
      exercise_id: block.exercise_id,
      time: block.time,
    });
  }
  closeDayModal();
  await loadWeek();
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

    <section class="calendar-section rounded-xl border bg-card text-card-foreground shadow">
      <h2 class="section-title">
        <svg class="section-title__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M3 3v18h18M7 15l4-5 3 3 5-7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        {{ $t("calendar.adherenceTitle") }}
      </h2>
      <AdherenceHeatmap :days="heatmapDays" />
    </section>

    <section class="calendar-section rounded-xl border bg-card text-card-foreground shadow">
      <h2 class="section-title">
        <svg class="section-title__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 3v4M16 3v4M4 10h16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        {{ $t("calendar.weekType.title") }}
      </h2>
      <div class="week-type-bar">
        <div v-for="day in weekTypeDays" :key="day.date" class="week-type-bar__day">
          <span class="week-type-bar__weekday">{{ day.label }}</span>
          <span class="week-type-bar__badge" :class="`week-type-bar__badge--${day.dayType ?? 'rest'}`">
            {{ day.dayType ?? $t("calendar.weekType.restDay") }}
          </span>
        </div>
      </div>
    </section>

    <section class="calendar-section rounded-xl border bg-card text-card-foreground shadow">
      <h2 class="section-title">
        <svg class="section-title__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4 19h16M8 19V9m4 10V5m4 14v-7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        {{ $t("calendar.hardSets.title") }}
      </h2>
      <BarChart :bars="hardSetBars" :width="360" :height="150" />
      <p class="hard-sets-note">{{ $t("calendar.hardSets.noTargetNote") }}</p>
    </section>
  </template>

  <!-- Batch 11 Punkt 2/3: natives <dialog> statt eigener Overlay-Komponente/neuer Dependency. Nur
       Zeit editierbar (kein Übung hinzufügen/entfernen - siehe Begründung im Umsetzungsplan). -->
  <dialog ref="dayModalEl" class="day-modal rounded-xl border bg-card text-card-foreground shadow">
    <h3>{{ dayModalDateLabel }}</h3>

    <p v-if="dayModalBlocks.length === 0" class="day-modal__empty">{{ $t("calendar.dayModal.restDay") }}</p>

    <div v-for="block in dayModalBlocks" :key="block.exercise_id" class="day-modal__row">
      <span class="day-modal__name">{{ exerciseName(block.exercise_id) }}</span>
      <label class="day-modal__time">
        {{ $t("calendar.dayModal.timeLabel") }}
        <input v-model="block.time" type="time" />
      </label>
    </div>

    <div class="day-modal__actions">
      <Button type="button" variant="outline" @click="closeDayModal">
        {{ $t("calendar.dayModal.cancel") }}
      </Button>
      <Button type="button" @click="saveDayModal">{{ $t("calendar.dayModal.save") }}</Button>
    </div>
  </dialog>
</template>

<style scoped>
/* Batch 13 (catchier): Card-Wrapper um die drei additiven Sections unterhalb des FullCalendar-
   Wochenrasters (gleiches Muster wie TodayView.vue/MoreView.vue), Kalender-Widget selbst bewusst
   unangetastet (Designer-Entscheidung Batch 6/11: kein Ersatz, nur additive Erweiterung). */
.calendar-section {
  margin-top: var(--space-6);
  padding: var(--space-4);
}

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

.week-type-bar {
  display: flex;
  justify-content: space-between;
  gap: var(--space-1);
}

.week-type-bar__day {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-1);
}

.week-type-bar__weekday {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.week-type-bar__badge {
  min-width: 2.5em;
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-pill);
  font-size: 0.75rem;
  font-weight: var(--font-weight-semibold);
  text-align: center;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
}

.week-type-bar__badge--A,
.week-type-bar__badge--B {
  background: var(--color-accent);
  border-color: var(--color-accent);
  color: var(--color-accent-contrast);
}

.hard-sets-note {
  margin-top: var(--space-1);
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

/* Batch 11 Punkt 1: dayCellContent injects raw (non-Vue-compiled) HTML into FullCalendar's own DOM,
   so it never carries the scope attribute - same :deep() reasoning as the .fc rebind above. */
.calendar-wrap :deep(.calendar-day-dot) {
  display: block;
  width: 6px;
  height: 6px;
  margin: 2px auto 0;
  border-radius: 50%;
  border: 1px solid var(--color-border);
}

.calendar-wrap :deep(.calendar-day-dot--active) {
  background: var(--color-accent);
  border-color: var(--color-accent);
}

/* Batch 11 Punkt 2/3: native <dialog>, styled with the same .card/.btn tokens as the rest of the
   app rather than a bespoke overlay component. */
.day-modal {
  width: min(90vw, 420px);
  padding: var(--space-4);
}

.day-modal::backdrop {
  background: rgb(0 0 0 / 0.5);
}

.day-modal__empty {
  color: var(--color-text-muted);
}

.day-modal__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  padding: var(--space-2) 0;
  border-bottom: 1px solid var(--color-border);
}

.day-modal__time {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.day-modal__actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
  margin-top: var(--space-4);
}

</style>
