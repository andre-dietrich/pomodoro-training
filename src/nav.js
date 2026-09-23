import { House, TrendingUp, Dumbbell, Ellipsis } from "@lucide/vue";

// Task 20 (Spec §3.1): 4-tab nav. Training and Calendar are no longer top-level tabs - Training is
// reached from Today (NextUnitCard/DaySheet), rendered fullscreen via the "flow" layout; Calendar's
// week view moved into Today's WeekStrip + Mehr › Zeitplan (Task 27, which also deleted CalendarView
// and its /calendar route - now a plain redirect to "/"). `icon` is the imported lucide component
// itself - BottomNav.vue/SidebarNav.vue render it directly via <component :is>.
export const NAV_TABS = [
  { to: "/", labelKey: "nav.today", icon: House },
  { to: "/progress", labelKey: "nav.progress", icon: TrendingUp },
  { to: "/exercises", labelKey: "nav.exercises", icon: Dumbbell },
  { to: "/more", labelKey: "nav.more", icon: Ellipsis },
];

// A tab is active for its own path and any path nested under it (e.g. "/progress/overview" or
// "/more/schedule"), matched by path prefix rather than vue-router's ancestor-route-record check -
// /more/schedule etc. are flat sibling routes (meta.parent: "more"), not nested children of /more,
// so the router's own active-route-record matching wouldn't mark /more active for them. "/" is
// matched exactly only, otherwise every route would count as nested under it.
export function isTabActive(currentPath, tabPath) {
  if (tabPath === "/") return currentPath === "/";
  return currentPath === tabPath || currentPath.startsWith(`${tabPath}/`);
}
