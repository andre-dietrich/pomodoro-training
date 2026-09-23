<script setup>
import { reactiveOmit } from "@vueuse/core";
import { TabsTrigger, useForwardProps } from "reka-ui";
import { cn } from "@/lib/utils";

const props = defineProps({
  value: { type: [String, Number], required: true },
  disabled: { type: Boolean, required: false },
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

// Styling below reacts to the ancestor TabsList's data-variant (see TabsList.vue's `group` +
// data-variant binding) via group-data-[variant=...] so callers only set the variant once, on the
// list: default/segmented share the subtle bg-background active fill (segmented adds w-full so
// each trigger fills its equal-width grid column); pills becomes a pill-shaped chip filled with
// the primary color when active.
</script>

<template>
  <TabsTrigger
    v-bind="forwardedProps"
    :class="
      cn(
        'inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow',
        'group-data-[variant=segmented]:w-full',
        'group-data-[variant=pills]:rounded-full group-data-[variant=pills]:border group-data-[variant=pills]:border-input group-data-[variant=pills]:px-4 group-data-[variant=pills]:py-2 group-data-[variant=pills]:data-[state=active]:border-transparent group-data-[variant=pills]:data-[state=active]:bg-primary group-data-[variant=pills]:data-[state=active]:text-primary-foreground group-data-[variant=pills]:data-[state=active]:shadow-none',
        props.class,
      )
    "
  >
    <span class="truncate">
      <slot />
    </span>
  </TabsTrigger>
</template>
