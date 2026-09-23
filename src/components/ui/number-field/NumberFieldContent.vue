<script setup>
import { cn } from "@/lib/utils";

const props = defineProps({
  class: {
    type: [Boolean, null, String, Object, Array],
    required: false,
    skipCheck: true,
  },
});
</script>

<template>
  <div
    :class="
      cn(
        'flex items-center justify-between gap-2 rounded-md border border-input bg-transparent',
        props.class,
      )
    "
  >
    <slot />
  </div>
</template>
