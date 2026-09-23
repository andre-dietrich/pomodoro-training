<script setup>
// Task 20 (Spec §3.1): layout for the 4 tab routes (Today/Progress/Exercises/More) plus /calendar
// (reachable without its own nav tab, see src/router/index.js). Owns its own <router-view> - tab-to-
// tab navigation fades in place here; the flow-up/flow-down slide for entering/leaving a "flow"
// route (Training, Onboarding, Assessment) happens one level up, in App.vue, around this whole
// layout instance.
import SidebarNav from "../components/SidebarNav.vue";
import BottomNav from "../components/BottomNav.vue";
</script>

<template>
  <SidebarNav />
  <main>
    <router-view v-slot="{ Component }">
      <Transition name="tab-fade" mode="out-in">
        <component :is="Component" />
      </Transition>
    </router-view>
  </main>
  <BottomNav />
</template>
