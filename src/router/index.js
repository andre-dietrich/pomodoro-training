import { createRouter, createWebHistory } from "vue-router";
import { useProfileStore } from "../stores/profile.js";
import { useBootstrapStore } from "../stores/bootstrap.js";

// Task 20 (Spec §3.1): route table + meta.layout ("tabs" default, "flow") + the single auth/
// onboarding guard. Layouts (src/layouts/TabsLayout.vue, FlowLayout.vue) are chosen in App.vue from
// `route.meta.layout`, not here - this file only declares which layout + gates apply per route.
//
// /progress is a real nested-route parent (component: ProgressView renders the shell - PageHeader +
// segmented Tabs - with its children rendered via its own <router-view>); /more/schedule and
// /more/equipment are flat sibling routes instead (meta.parent: "more" is just informational, e.g.
// for a future breadcrumb/back-target - they are NOT vue-router children of /more).
//
// /calendar: Task 27 deletes CalendarView.vue (FullCalendar week grid → Heute's WeekStrip/DaySheet +
// Mehr › Zeitplan, spec §3.1) - the route itself stays as a plain redirect to "/" so an old bookmark/
// link doesn't 404.
//
// `buildRoutes(overrides)` lets src/router/index.test.js swap the real `() => import(".vue")` loaders
// for plain stub objects keyed by route name: vue-router resolves entering records' components
// during navigation (extractComponentsGuards), even for a route the guard immediately redirects
// away from, and plain Node (node:test, no bundler) can't parse a raw .vue file. A stub is a
// synchronously-"resolved" component (not a loader function), so no import ever happens.
function buildRoutes(overrides = {}) {
  const load = (name, loader) => overrides[name] ?? loader;

  return [
    {
      path: "/",
      name: "today",
      component: load("today", () => import("../views/TodayView.vue")),
      meta: { layout: "tabs", requiresProfile: true, requiresBaseline: true },
    },
    {
      // No `name` here on purpose: a named parent with an unnamed empty-path redirect child is a
      // known vue-router footgun (its own docs warn about it) - nothing navigates to this route by
      // name (NAV_TABS etc. all use the literal "/progress" path), so the name buys nothing.
      path: "/progress",
      redirect: "/progress/overview",
      component: load("progress", () => import("../views/ProgressView.vue")),
      meta: { layout: "tabs", requiresProfile: true },
      children: [
        {
          path: "overview",
          name: "progress-overview",
          component: load("progress-overview", () => import("../views/progress/OverviewTab.vue")),
        },
        {
          path: "you",
          name: "progress-you",
          component: load("progress-you", () => import("../views/progress/YouTab.vue")),
        },
        {
          path: "forecast",
          name: "progress-forecast",
          component: load("progress-forecast", () => import("../views/progress/ForecastTab.vue")),
        },
        {
          path: "history",
          name: "progress-history",
          component: load("progress-history", () => import("../views/progress/HistoryTab.vue")),
        },
      ],
    },
    {
      path: "/exercises",
      name: "exercises",
      component: load("exercises", () => import("../views/ExerciseLibraryView.vue")),
      meta: { layout: "tabs" },
    },
    {
      path: "/more",
      name: "more",
      component: load("more", () => import("../views/MoreView.vue")),
      meta: { layout: "tabs" },
    },
    {
      path: "/more/schedule",
      name: "more-schedule",
      component: load("more-schedule", () => import("../views/more/ScheduleView.vue")),
      meta: { layout: "tabs", parent: "more" },
    },
    {
      path: "/more/equipment",
      name: "more-equipment",
      component: load("more-equipment", () => import("../views/more/EquipmentView.vue")),
      meta: { layout: "tabs", parent: "more" },
    },
    { path: "/calendar", redirect: "/" },
    {
      path: "/training",
      name: "training",
      component: load("training", () => import("../views/TrainingView.vue")),
      meta: { layout: "flow", requiresBaseline: true },
    },
    {
      path: "/onboarding",
      name: "onboarding",
      component: load("onboarding", () => import("../views/OnboardingView.vue")),
      meta: { layout: "flow", public: true },
    },
    {
      path: "/assessment/:kind(baseline|benchmark)",
      name: "assessment",
      component: load("assessment", () => import("../views/AssessmentView.vue")),
      meta: { layout: "flow", requiresProfile: true },
    },
    {
      // Das Backup steht im Hash: der wird nie an den Server geschickt (README §87).
      path: "/import",
      name: "import",
      component: load("import", () => import("../views/ImportView.vue")),
      meta: { layout: "flow" },
    },
    { path: "/baseline", redirect: "/assessment/baseline" },
    { path: "/benchmark", redirect: "/assessment/benchmark" },
  ];
}

// Exported (rather than a pre-built singleton) so src/router/index.test.js can build a router on
// `createMemoryHistory()` (instead of the real `createWebHistory()`, which touches `window` and
// would break importing this module under plain node:test) and inject stub components - same route
// table + guard either way. main.js calls this once to get the app's real router.
export function createAppRouter({ history, components } = {}) {
  const router = createRouter({
    // PUBLIC_URL: Unterpfad beim GitHub-Pages-Build (.github/workflows/pages.yml), sonst leer -> "/".
    history: history ?? createWebHistory(process.env.PUBLIC_URL),
    routes: buildRoutes(components),
  });

  router.beforeEach(async (to) => {
    if (to.meta.public) return true;

    const bootstrap = useBootstrapStore();
    await bootstrap.ensure();

    const profileStore = useProfileStore();
    if (to.meta.requiresProfile && !profileStore.isComplete) return "/onboarding";
    if (to.meta.requiresBaseline && !bootstrap.hasBaseline) return "/assessment/baseline";

    return true;
  });

  return router;
}
