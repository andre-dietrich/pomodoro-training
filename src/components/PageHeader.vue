<script setup>
// App-Composite (§3.4): einheitlicher Seitenkopf für die Tab-Views (Titel + optionaler Untertitel +
// rechter Slot für Aktionen), ersetzt bislang wiederholte <h1>-Muster pro View. Reine Anzeige, keine
// eigene Logik - Views bleiben verantwortlich für ihre Daten.
// `eyebrow` (optional, Task 22): kleine gedämpfte Zeile ÜBER dem Titel (z. B. Datum über der
// Begrüßung auf Heute) - `subtitle` bleibt die Zeile darunter.
defineProps({
  eyebrow: { type: String, default: null },
  title: { type: String, required: true },
  subtitle: { type: String, default: null },
});
</script>

<template>
  <header class="flex items-center justify-between gap-3">
    <div class="min-w-0">
      <p v-if="eyebrow" class="text-sm text-muted-foreground leading-normal">{{ eyebrow }}</p>
      <h1 class="text-xl font-semibold leading-tight">{{ title }}</h1>
      <p v-if="subtitle" class="text-sm text-muted-foreground leading-normal">{{ subtitle }}</p>
    </div>
    <div v-if="$slots.default" class="flex shrink-0 items-center gap-2">
      <slot />
    </div>
  </header>
</template>
