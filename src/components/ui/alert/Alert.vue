<script setup>
import { cn } from "@/lib/utils";
import { alertVariants } from ".";

const props = defineProps({
  variant: { type: null, required: false, default: "info" },
  class: {
    type: [Boolean, null, String, Object, Array],
    required: false,
    skipCheck: true,
  },
});
</script>

<template>
  <div role="alert" :class="cn(alertVariants({ variant }), props.class)">
    <slot name="icon" />
    <slot />
  </div>
</template>
