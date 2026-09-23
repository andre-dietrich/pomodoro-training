<script setup>
// App-Composite (§3.4): einheitliche Abschnittsüberschrift (Icon + Titel + optionaler rechter
// Slot), ersetzt die bisher pro View lokal duplizierten .section-title/.section-title__icon-Muster
// (TodayView/CalendarView/MoreView) - `icon` ist eine bereits importierte lucide-Komponente, kein
// String-Key, damit der Aufrufer frei bleibt, welches Icon passt.
defineProps({
  title: { type: String, required: true },
  icon: { type: [Object, Function], default: null },
});
</script>

<template>
  <h3 class="flex items-center gap-1 text-sm font-semibold text-muted-foreground">
    <component :is="icon" v-if="icon" class="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
    <span class="flex-1">{{ title }}</span>
    <span v-if="$slots.default" class="flex shrink-0 items-center gap-2">
      <slot />
    </span>
  </h3>
</template>
