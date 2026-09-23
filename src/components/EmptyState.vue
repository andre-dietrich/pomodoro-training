<script setup>
import { Button } from "@/components/ui/button";

// App-Composite (§3.4): einheitlicher Leerzustand (z.B. Übungsliste ohne Treffer, Fortschritt ohne
// Daten) - Icon + Titel + optionaler Text + optionale Aktion. `actionLabel` rendert einen Default-
// Button, der "action" emitted; ein Aufrufer, der stattdessen eigenes Markup braucht, nutzt den
// #action-Slot statt actionLabel.
defineProps({
  icon: { type: [Object, Function], default: null },
  title: { type: String, required: true },
  text: { type: String, default: null },
  actionLabel: { type: String, default: null },
});
defineEmits(["action"]);
</script>

<template>
  <div class="flex flex-col items-center gap-3 py-8 text-center text-muted-foreground">
    <component :is="icon" v-if="icon" class="h-10 w-10 shrink-0" aria-hidden="true" />
    <div class="flex flex-col gap-1">
      <p class="text-base font-medium text-foreground">{{ title }}</p>
      <p v-if="text" class="text-sm">{{ text }}</p>
    </div>
    <slot name="action">
      <Button v-if="actionLabel" type="button" variant="outline" @click="$emit('action')">
        {{ actionLabel }}
      </Button>
    </slot>
  </div>
</template>
