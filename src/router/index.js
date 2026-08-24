import { createRouter, createWebHistory } from "vue-router";

const routes = [
  { path: "/", name: "today", component: () => import("../views/TodayView.vue") },
  { path: "/training", name: "training", component: () => import("../views/TrainingView.vue") },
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
