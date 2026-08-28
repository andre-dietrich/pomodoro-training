<script setup>
defineProps({
  icon: { type: String, required: true }, // "home" | "dumbbell" | "book" | "calendar" | "trend" | "more"
});
</script>

<template>
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path v-if="icon === 'home'" d="M4 11.5 12 4l8 7.5M6 10v9h5v-5h2v5h5v-9" />
    <path
      v-else-if="icon === 'dumbbell'"
      d="M4 10v4M2 9.5v5M8 7v10M6 7h4v10H6zM18 7h-4v10h4zM16 7v10M22 9.5v5M20 10v4"
    />
    <path
      v-else-if="icon === 'book'"
      d="M12 6.5c-1.6-1.3-3.7-2-6-2v12.5c2.3 0 4.4.7 6 2 1.6-1.3 3.7-2 6-2V4.5c-2.3 0-4.4.7-6 2zM12 6.5v12.5"
    />
    <path
      v-else-if="icon === 'calendar'"
      d="M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 3v4M16 3v4M4 10h16"
    />
    <path v-else-if="icon === 'trend'" d="M4 20V10M10 20V4M16 20v-7M22 20V8" />
    <g v-else-if="icon === 'more'" fill="currentColor" stroke="none">
      <circle cx="5" cy="12" r="1.75" />
      <circle cx="12" cy="12" r="1.75" />
      <circle cx="19" cy="12" r="1.75" />
    </g>
  </svg>
</template>
