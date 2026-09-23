<script setup>
import { computed, onUnmounted } from "vue";
import { Button } from "@/components/ui/button";
import { Minus, Plus } from "@lucide/vue";

// App-Composite (§3.4): großer ±-Stepper (56x56 Buttons, 40px Wert) für Wiederholungen/RIR/Last -
// ersetzt die bisherigen handgerollten .set-logger__stepper-Buttons (SetLogger.vue). Long-Press
// wiederholt automatisch (150ms-Intervall nach 400ms initialer Verzögerung), damit ein größerer
// Sprung nicht Dutzende Einzeltaps braucht.
const props = defineProps({
  modelValue: { type: Number, required: true },
  min: { type: Number, default: 0 },
  max: { type: Number, default: 100 },
  step: { type: Number, default: 1 },
  label: { type: String, default: null },
  ariaLabel: { type: String, default: null },
});
const emit = defineEmits(["update:modelValue"]);

const LONG_PRESS_DELAY_MS = 400;
const LONG_PRESS_INTERVAL_MS = 150;

let timeoutId = null;
let intervalId = null;

const canDecrement = computed(() => props.modelValue > props.min);
const canIncrement = computed(() => props.modelValue < props.max);

function apply(delta) {
  const next = Math.min(props.max, Math.max(props.min, props.modelValue + delta));
  if (next !== props.modelValue) emit("update:modelValue", next);
}

function clearTimers() {
  clearTimeout(timeoutId);
  clearInterval(intervalId);
  timeoutId = null;
  intervalId = null;
}

// pointerdown fires the first step immediately (like a plain click would), then arms a delayed
// auto-repeat - pointerup/-leave/-cancel below always tear it back down, even if the pointer
// wandered off the button (which would otherwise leave the interval running forever).
function startPress(delta) {
  apply(delta);
  timeoutId = setTimeout(() => {
    intervalId = setInterval(() => apply(delta), LONG_PRESS_INTERVAL_MS);
  }, LONG_PRESS_DELAY_MS);
}

onUnmounted(clearTimers);
</script>

<template>
  <div class="flex flex-col items-center gap-1">
    <span v-if="label" class="metric-label">{{ label }}</span>
    <div class="flex items-center gap-3">
      <Button
        type="button"
        variant="outline"
        size="icon-lg"
        class="size-14"
        :disabled="!canDecrement"
        :aria-label="$t('training.decrement')"
        @pointerdown="startPress(-step)"
        @pointerup="clearTimers"
        @pointerleave="clearTimers"
        @pointercancel="clearTimers"
      >
        <Minus class="h-5 w-5" />
      </Button>
      <output
        class="metric-value min-w-[2ch] text-center text-2xl"
        role="spinbutton"
        :aria-label="ariaLabel ?? label ?? undefined"
        :aria-valuenow="modelValue"
        :aria-valuemin="min"
        :aria-valuemax="max"
      >
        {{ modelValue }}
      </output>
      <Button
        type="button"
        variant="outline"
        size="icon-lg"
        class="size-14"
        :disabled="!canIncrement"
        :aria-label="$t('training.increment')"
        @pointerdown="startPress(step)"
        @pointerup="clearTimers"
        @pointerleave="clearTimers"
        @pointercancel="clearTimers"
      >
        <Plus class="h-5 w-5" />
      </Button>
    </div>
  </div>
</template>
