<script setup>
import { useRoute } from "vue-router";
import { NAV_TABS, isTabActive } from "../nav.js";

const route = useRoute();
</script>

<template>
  <nav class="bottom-nav">
    <router-link
      v-for="tab in NAV_TABS"
      :key="tab.to"
      :to="tab.to"
      class="bottom-nav__item"
      :class="{ 'bottom-nav__item--active': isTabActive(route.path, tab.to) }"
    >
      <component :is="tab.icon" class="bottom-nav__icon" aria-hidden="true" />
      <span class="bottom-nav__label">{{ $t(tab.labelKey) }}</span>
    </router-link>
  </nav>
</template>

<style scoped>
.bottom-nav {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 10;
  height: var(--nav-height);
  display: flex;
  background: var(--color-surface);
  border-top: 1px solid var(--color-border);
  padding-bottom: env(safe-area-inset-bottom);
}

/* SidebarNav takes over at this width - see tokens.css's --sidebar-width breakpoint note. */
@media (min-width: 900px) {
  .bottom-nav {
    display: none;
  }
}

.bottom-nav__item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  text-decoration: none;
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}

.bottom-nav__icon {
  width: 24px;
  height: 24px;
}

.bottom-nav__item--active {
  color: var(--color-accent);
}
</style>
