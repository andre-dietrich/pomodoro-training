<script setup>
const tabs = [
  { to: "/", labelKey: "nav.today", icon: "🏠" },
  { to: "/training", labelKey: "nav.training", icon: "🏋" },
  { to: "/calendar", labelKey: "nav.calendar", icon: "📅" },
  { to: "/progress", labelKey: "nav.progress", icon: "📈" },
  { to: "/more", labelKey: "nav.more", icon: "⋯" },
];
</script>

<template>
  <nav class="bottom-nav">
    <router-link
      v-for="tab in tabs"
      :key="tab.to"
      :to="tab.to"
      class="bottom-nav__item"
      active-class="bottom-nav__item--active"
    >
      <span class="bottom-nav__icon" aria-hidden="true">{{ tab.icon }}</span>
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
  height: var(--nav-height);
  display: flex;
  background: var(--color-surface);
  border-top: 1px solid var(--color-border);
  padding-bottom: env(safe-area-inset-bottom);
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
  font-size: 0.75rem;
}

.bottom-nav__icon {
  font-size: 1.25rem;
}

.bottom-nav__item--active {
  color: var(--color-accent);
}
</style>
