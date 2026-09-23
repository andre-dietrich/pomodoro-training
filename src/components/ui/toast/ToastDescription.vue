<script setup>
import { reactiveOmit } from "@vueuse/core";
import { ToastDescription } from "reka-ui";
import { cn } from "@/lib/utils";

const props = defineProps({
  asChild: { type: Boolean, required: false },
  as: { type: null, required: false },
  class: {
    type: [Boolean, null, String, Object, Array],
    required: false,
    skipCheck: true,
  },
});

const delegatedProps = reactiveOmit(props, "class");
</script>

<template>
  <ToastDescription v-bind="delegatedProps" :class="cn('text-sm opacity-90', props.class)">
    <slot />
  </ToastDescription>
</template>
