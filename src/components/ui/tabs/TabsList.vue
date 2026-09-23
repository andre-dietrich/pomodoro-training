<script setup>
import { reactiveOmit } from "@vueuse/core";
import { cva } from "class-variance-authority";
import { TabsList } from "reka-ui";
import { cn } from "@/lib/utils";

// "group" + "data-variant" let TabsTrigger style itself per-variant via group-data-[variant=...]
// without callers having to repeat the variant on every trigger.
const tabsListVariants = cva("group inline-flex items-center text-muted-foreground", {
  variants: {
    variant: {
      default: "justify-center rounded-lg bg-muted p-1",
      segmented: "grid w-full auto-cols-fr grid-flow-col rounded-lg bg-muted p-1",
      pills: "w-full justify-start gap-2 bg-transparent p-0",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

const props = defineProps({
  variant: { type: null, required: false, default: "default" },
  loop: { type: Boolean, required: false },
  asChild: { type: Boolean, required: false },
  as: { type: null, required: false },
  class: {
    type: [Boolean, null, String, Object, Array],
    required: false,
    skipCheck: true,
  },
});

const delegatedProps = reactiveOmit(props, "class", "variant");
</script>

<template>
  <TabsList
    v-bind="delegatedProps"
    :data-variant="variant"
    :class="cn(tabsListVariants({ variant }), props.class)"
  >
    <slot />
  </TabsList>
</template>
