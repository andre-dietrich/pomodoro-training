<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";
import { NAV_TABS, isTabActive } from "../nav.js";

const { locale } = useI18n();
const route = useRoute();

const today = computed(() =>
  new Date().toLocaleDateString(locale.value, { weekday: "long", day: "numeric", month: "long" }),
);
</script>

<template>
  <nav class="sidebar-nav">
    <div class="sidebar-nav__brand">
      <span class="sidebar-nav__name">Pomodoro-Training</span>
      <span class="sidebar-nav__date">{{ today }}</span>
    </div>

    <router-link
      v-for="tab in NAV_TABS"
      :key="tab.to"
      :to="tab.to"
      class="sidebar-nav__item"
      :class="{ 'sidebar-nav__item--active': isTabActive(route.path, tab.to) }"
    >
      <component :is="tab.icon" class="sidebar-nav__icon" aria-hidden="true" />
      <span>{{ $t(tab.labelKey) }}</span>
    </router-link>
  </nav>
</template>

<style scoped>
.sidebar-nav {
  display: none;
}

/* BottomNav takes over below this width - see tokens.css's --sidebar-width breakpoint note. */
@media (min-width: 900px) {
  .sidebar-nav {
    display: flex;
    flex-direction: column;
    position: fixed;
    left: 0;
    top: 0;
    bottom: 0;
    width: var(--sidebar-width);
    background: var(--color-surface);
    border-right: 1px solid var(--color-border);
    padding: var(--space-6) 0;
    overflow-y: auto;
  }
}

.sidebar-nav__brand {
  padding: 0 var(--space-4) var(--space-6);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.sidebar-nav__name {
  font-weight: var(--font-weight-bold);
  font-size: var(--font-size-lg);
}

.sidebar-nav__date {
  font-size: var(--font-size-xs);
  color: var(--color-text-muted);
}

.sidebar-nav__item {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  color: var(--color-text-muted);
  text-decoration: none;
  border-left: 3px solid transparent;
  font-size: var(--font-size-sm);
}

.sidebar-nav__item:hover {
  box-shadow: var(--shadow-md);
}

.sidebar-nav__icon {
  width: 22px;
  height: 22px;
}

.sidebar-nav__item--active {
  color: var(--color-accent);
  border-left-color: var(--color-accent);
  font-weight: var(--font-weight-semibold);
}
</style>
