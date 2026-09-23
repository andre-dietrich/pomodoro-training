import { createRouter, createWebHistory } from "vue-router";
import { useTrainingLogStore } from "../stores/trainingLog.js";

const routes = [
  { path: "/", name: "today", component: () => import("../views/TodayView.vue") },
  { path: "/training", name: "training", component: () => import("../views/TrainingView.vue") },
  { path: "/exercises", name: "exercises", component: () => import("../views/ExerciseLibraryView.vue") },
  { path: "/calendar", name: "calendar", component: () => import("../views/CalendarView.vue") },
  { path: "/progress", name: "progress", component: () => import("../views/ProgressView.vue") },
  { path: "/more", name: "more", component: () => import("../views/MoreView.vue") },
  { path: "/onboarding", name: "onboarding", component: () => import("../views/OnboardingView.vue") },
  { path: "/baseline", name: "baseline", component: () => import("../views/BaselineAssistantView.vue") },
  { path: "/benchmark", name: "benchmark", component: () => import("../views/BenchmarkView.vue") },
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
});

// Shared by TodayView and TrainingView: without a completed baseline there's no load history,
// so a live session started directly (e.g. via BottomNav → /training) would show 0 kg for every
// load exercise. Both views must call this before proceeding, not duplicate the check.
export async function loadBenchmarksOrRedirect(router) {
  const trainingLog = useTrainingLogStore();
  await trainingLog.load();
  if (trainingLog.benchmarks.length === 0) {
    router.replace("/baseline");
    return null;
  }
  return trainingLog.benchmarks;
}
