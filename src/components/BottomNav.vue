<script setup>
const tabs = [
  { to: "/", labelKey: "nav.today", icon: "home" },
  { to: "/training", labelKey: "nav.training", icon: "dumbbell" },
  { to: "/calendar", labelKey: "nav.calendar", icon: "calendar" },
  { to: "/progress", labelKey: "nav.progress", icon: "trend" },
  { to: "/more", labelKey: "nav.more", icon: "more" },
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
      <svg
        class="bottom-nav__icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path
          v-if="tab.icon === 'home'"
          d="M4 11.5 12 4l8 7.5M6 10v9h5v-5h2v5h5v-9"
        />
        <path
          v-else-if="tab.icon === 'dumbbell'"
          d="M4 10v4M2 9.5v5M8 7v10M6 7h4v10H6zM18 7h-4v10h4zM16 7v10M22 9.5v5M20 10v4"
        />
        <path
          v-else-if="tab.icon === 'calendar'"
          d="M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 3v4M16 3v4M4 10h16"
        />
        <path
          v-else-if="tab.icon === 'trend'"
          d="M4 20V10M10 20V4M16 20v-7M22 20V8"
        />
        <g v-else-if="tab.icon === 'more'" fill="currentColor" stroke="none">
          <circle cx="5" cy="12" r="1.75" />
          <circle cx="12" cy="12" r="1.75" />
          <circle cx="19" cy="12" r="1.75" />
        </g>
      </svg>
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
  width: 24px;
  height: 24px;
}

.bottom-nav__item--active {
  color: var(--color-accent);
}
</style>
