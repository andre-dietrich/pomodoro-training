<script setup>
import { ChevronRight } from "@lucide/vue";

// App-Composite (§3.4): eine Zeile der Settings-Liste (MoreView, Task 21) - Icon + Label + optionaler
// Wert rechts, wird bei `to` ein router-link mit Chevron, sonst ein reines <div> (der Default-Slot
// erlaubt trotzdem eigenes Interaktions-Markup, z.B. ein Select/Switch statt eines simplen Werts).
// `chevron` (Task 27, optional): überschreibt, ob der Chevron gezeichnet wird - Standard bleibt an
// `to` gekoppelt, aber eine klickbare Zeile ohne Route (z.B. MoreView "Exportieren" -> Sheet statt
// Navigation) kann so trotzdem den gewohnten Chevron-Affordance zeigen (Klick-Listener kommt dann
// per normalem Vue-Attribut-Fallthrough auf dem gerenderten <div> an).
defineProps({
  icon: { type: [Object, Function], default: null },
  label: { type: String, required: true },
  value: { type: String, default: null },
  to: { type: [String, Object], default: null },
  chevron: { type: Boolean, default: null },
});
</script>

<template>
  <component
    :is="to ? 'router-link' : 'div'"
    :to="to ?? undefined"
    class="flex min-h-11 items-center gap-3 py-2 text-foreground no-underline"
  >
    <component :is="icon" v-if="icon" class="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    <span class="flex-1 text-base">{{ label }}</span>
    <slot>
      <span v-if="value" class="text-sm text-muted-foreground">{{ value }}</span>
    </slot>
    <ChevronRight v-if="chevron ?? !!to" class="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
  </component>
</template>
