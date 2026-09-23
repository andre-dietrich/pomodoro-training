<script setup>
// Task 20 (Spec §3.1): layout for the 4 tab routes (Today/Progress/Exercises/More) plus their flat
// /more/schedule, /more/equipment siblings (see src/router/index.js). Owns its own <router-view> - tab-to-
// tab navigation fades in place here; the flow-up/flow-down slide for entering/leaving a "flow"
// route (Training, Onboarding, Assessment) happens one level up, in App.vue, around this whole
// layout instance.
import SidebarNav from "../components/SidebarNav.vue";
import BottomNav from "../components/BottomNav.vue";
</script>

<template>
  <div class="tabs-layout">
    <SidebarNav />
    <main>
      <router-view v-slot="{ Component, route }">
        <Transition name="tab-fade" mode="out-in">
          <!--
            Task 20 fix round 1 (found while re-verifying the App.vue blank-render fix in a real
            browser): several tab views (TodayView, the ProgressView shell, ...) have multi-root
            templates. <Transition> requires a single root to track - wrapping <component :is> in
            this plain div (instead of transitioning the routed component directly) gives it one,
            regardless of how many root nodes the routed view itself has. Without this, switching
            from a multi-root "leave" view to any other tab left the content area permanently blank
            (confirmed: clicking Today -> Progress rendered an empty <main>, same failure mode as
            the App.vue bug, just one level down).

            Keyed by the top-level matched record's own path (route.matched[0]), not route.path:
            /progress's own children (overview/you/forecast/history) share that same top-level
            record, so switching between them must NOT remount/fade this wrapper - only switching
            to a genuinely different tab (a different top-level record) should.
          -->
          <div :key="route.matched[0]?.path ?? route.path">
            <component :is="Component" />
          </div>
        </Transition>
      </router-view>
    </main>
    <BottomNav />
  </div>
</template>

<style scoped>
/* Task 20 fix round 1: App.vue's <Transition mode="out-in"> around <component :is="layoutComponent">
   requires a single root element per layout - a 3-root fragment (SidebarNav/main/BottomNav) made
   Vue warn ("renders non-element root node that cannot be animated") and silently render nothing.
   `display: contents` makes this wrapper invisible to the box model, so `main` still participates
   directly in #app's flex column (base.css's `#app { display: flex; flex-direction: column }` +
   `main { flex: 1 }`) exactly as before, and SidebarNav/BottomNav (both position: fixed) are
   unaffected either way.
*/
.tabs-layout {
  display: contents;
}
</style>
