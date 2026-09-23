<script setup>
import { useAttrs } from "vue";
import { ChevronRight } from "@lucide/vue";

// App-Composite (§3.4): eine Zeile der Settings-Liste (MoreView, Task 21) - Icon + Label + optionaler
// Wert rechts, wird bei `to` ein router-link mit Chevron, sonst ein reines <div> (der Default-Slot
// erlaubt trotzdem eigenes Interaktions-Markup, z.B. ein Select/Switch statt eines simplen Werts).
// `chevron` (Task 27, optional): überschreibt, ob der Chevron gezeichnet wird - Standard bleibt an
// `to` gekoppelt, aber eine klickbare Zeile ohne Route (z.B. MoreView "Exportieren" -> Sheet statt
// Navigation) kann so trotzdem den gewohnten Chevron-Affordance zeigen.
defineProps({
  icon: { type: [Object, Function], default: null },
  label: { type: String, required: true },
  value: { type: String, default: null },
  to: { type: [String, Object], default: null },
  chevron: { type: Boolean, default: null },
});

// Review fix round 1 (Task 27): a row without `to` but WITH a click listener (Exportieren/
// Datenschutz -> Sheet) used to render a plain <div> - a click fires on it fine via Vue's normal
// attrs fallthrough, but a <div> is neither focusable nor triggered by Enter/Space, so keyboard
// users had no way to open it. Rendering a real <button type="button"> in that one case instead
// (same layout classes, same YouTab.vue "button as row" precedent) fixes both for free; a row with
// neither `to` nor a click listener (the common label+value display row) stays a plain <div>.
const attrs = useAttrs();
</script>

<template>
  <component
    :is="to ? 'router-link' : attrs.onClick ? 'button' : 'div'"
    :type="!to && attrs.onClick ? 'button' : undefined"
    :to="to ?? undefined"
    class="flex min-h-11 w-full items-center gap-3 py-2 text-left text-foreground no-underline"
  >
    <component :is="icon" v-if="icon" class="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    <span class="flex-1 text-base">{{ label }}</span>
    <slot>
      <span v-if="value" class="text-sm text-muted-foreground">{{ value }}</span>
    </slot>
    <ChevronRight v-if="chevron ?? !!to" class="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
  </component>
</template>
