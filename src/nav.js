import { House, Dumbbell, BookOpen, CalendarDays, TrendingUp, Ellipsis } from "@lucide/vue";

// lucide-Sweep (Task 19): `icon` ist jetzt die importierte lucide-Komponente selbst (nicht mehr ein
// String-Key für die inzwischen gelöschte Icon-Wrapper-Komponente) - BottomNav.vue/SidebarNav.vue
// rendern sie direkt via <component :is>.
export const NAV_TABS = [
  { to: "/", labelKey: "nav.today", icon: House },
  { to: "/training", labelKey: "nav.training", icon: Dumbbell },
  { to: "/exercises", labelKey: "nav.exercises", icon: BookOpen },
  { to: "/calendar", labelKey: "nav.calendar", icon: CalendarDays },
  { to: "/progress", labelKey: "nav.progress", icon: TrendingUp },
  { to: "/more", labelKey: "nav.more", icon: Ellipsis },
];
