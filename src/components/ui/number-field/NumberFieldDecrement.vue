<script setup>
import { reactiveOmit } from "@vueuse/core";
import { Minus } from "@lucide/vue";
import { NumberFieldDecrement, useForwardProps } from "reka-ui";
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
const forwardedProps = useForwardProps(delegatedProps);
</script>

<template>
  <NumberFieldDecrement
    v-bind="forwardedProps"
    :class="
      cn(
        'flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-lg font-medium hover:bg-muted disabled:pointer-events-none disabled:opacity-50',
        props.class,
      )
    "
  >
    <slot>
      <Minus class="h-5 w-5" />
    </slot>
  </NumberFieldDecrement>
</template>
