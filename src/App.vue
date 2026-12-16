<script setup>
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import TabsLayout from "./layouts/TabsLayout.vue";
import FlowLayout from "./layouts/FlowLayout.vue";
import { Toaster } from "./components/ui/toast/index.js";
import { useEquipmentStore } from "./stores/equipment.js";
import { useSettingsStore } from "./stores/settings.js";
import { usePlanStore } from "./stores/plan.js";
import { getDueBlock } from "./domain/notifications.js";
import { EXERCISES } from "./data/exercises.js";
import { playChime } from "./sound.js";
import { toLocalDateString } from "./domain/date.js";

const CHECK_INTERVAL_MS = 60_000;
const LAYOUTS = { tabs: TabsLayout, flow: FlowLayout };

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const equipmentStore = useEquipmentStore();
const settingsStore = useSettingsStore();
const planStore = usePlanStore();

// Task 20 (Spec §3.1): layout is picked per-route from route.meta.layout ("tabs" is the default for
// routes that don't set one, e.g. none currently omit it, but this keeps App.vue independent of that
// invariant). `transitionName` is set from a second `router.beforeEach` (registered here, after the
// guard in router/index.js) rather than a route watcher, so it's already correct - flow-up entering a
// flow route, flow-down leaving one, tab-fade otherwise - by the time <component :is="layoutComponent">
// re-renders for the new route; a watcher on the route would only fire after that render happened.
const layoutComponent = computed(() => LAYOUTS[route.meta.layout] ?? TabsLayout);
const transitionName = ref("tab-fade");
router.beforeEach((to, from) => {
  const toFlow = to.meta.layout === "flow";
  const fromFlow = from.meta.layout === "flow";
  transitionName.value = toFlow && !fromFlow ? "flow-up" : !toFlow && fromFlow ? "flow-down" : "tab-fade";
});

const notifiedExerciseIds = [];
let intervalId = null;
let lastKnownDateStr = toLocalDateString(new Date());

// App.vue mountet nur einmal pro Tab-Lebensdauer (kein Remount bei Routenwechsel innerhalb der
// App); planStore.loadToday() lief bisher nur hier + in TodayView's onMounted. Bleibt der Tab über
// einen Tageswechsel hinweg offen (typisch für dieses Nutzungsszenario: ganztägig geöffnet im
// Büro), friert planStore.dayType/blocks/nextBlock auf dem alten Tag ein - reload erzwingt den
// bereits korrekten frischen Ladepfad neu. Nie während eines Flows (/training, /onboarding,
// /assessment/*: meta.layout "flow") - dort gingen ungespeicherte Schritte bzw. die laufende Pause
// verloren; der nächste Poll nach Verlassen des Flows lädt dann nach.
function reloadIfNewDay() {
  const current = toLocalDateString(new Date());
  if (current === lastKnownDateStr) return;
  if (route.meta?.layout === "flow") return;
  location.reload();
}

function checkDueBlock() {
  reloadIfNewDay();
  if (!settingsStore.data?.notificationsEnabled) return;
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  if (!planStore.blocks?.length) return;

  const due = getDueBlock(planStore.blocks, new Date(), notifiedExerciseIds);
  if (!due) return;

  notifiedExerciseIds.push(due.exercise_id);
  const exercise = EXERCISES.find((e) => e.id === due.exercise_id);
  new Notification("Pomodoro-Training", { body: t(`exercises.${exercise.id}.name`) });
  playChime();
}

onMounted(async () => {
  await equipmentStore.load();
  await settingsStore.load();
  if (equipmentStore.data) {
    await planStore.loadToday(equipmentStore.data);
  }
  intervalId = setInterval(checkDueBlock, CHECK_INTERVAL_MS);
});

onUnmounted(() => clearInterval(intervalId));
</script>

<template>
  <Transition :name="transitionName" mode="out-in">
    <component :is="layoutComponent" />
  </Transition>
  <Toaster />
</template>
