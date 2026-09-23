<script setup>
import { reactiveOmit } from "@vueuse/core";
import { NumberFieldInput, useForwardProps } from "reka-ui";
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
  <NumberFieldInput
    v-bind="forwardedProps"
    :class="
      cn(
        'h-11 w-full flex-1 bg-transparent text-center text-base font-semibold tabular-nums outline-none disabled:cursor-not-allowed disabled:opacity-50',
        props.class,
      )
    "
  />
</template>
