<script setup>
import { onMounted, onUnmounted } from "vue";
import { useI18n } from "vue-i18n";
import BottomNav from "./components/BottomNav.vue";
import SidebarNav from "./components/SidebarNav.vue";
import { useEquipmentStore } from "./stores/equipment.js";
import { useSettingsStore } from "./stores/settings.js";
import { usePlanStore } from "./stores/plan.js";
import { getDueBlock } from "./domain/notifications.js";
import { EXERCISES } from "./data/exercises.js";
import { playChime } from "./sound.js";

const CHECK_INTERVAL_MS = 60_000;

const { t } = useI18n();
const equipmentStore = useEquipmentStore();
const settingsStore = useSettingsStore();
const planStore = usePlanStore();

const notifiedExerciseIds = [];
let intervalId = null;

function checkDueBlock() {
  if (!settingsStore.data?.notificationsEnabled) return;
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  if (!planStore.blocks?.length) return;

  const due = getDueBlock(planStore.blocks, new Date(), notifiedExerciseIds);
  if (!due) return;

  notifiedExerciseIds.push(due.exercise_id);
  const exercise = EXERCISES.find((e) => e.id === due.exercise_id);
  new Notification("MicroStrength", { body: t(`exercises.${exercise.id}.name`) });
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
  <SidebarNav />
  <main>
    <router-view />
  </main>
  <BottomNav />
</template>
