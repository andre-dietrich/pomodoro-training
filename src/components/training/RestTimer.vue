<script setup>
import { ref, onMounted, onUnmounted, computed } from "vue";
import { formatSeconds } from "../../domain/timer.js";
import { playChime } from "../../sound.js";
import ProgressRing from "../ProgressRing.vue";
import { Card } from "@/components/ui/card";

const props = defineProps({
  seconds: { type: Number, default: 150 },
});
const emit = defineEmits(["done"]);

const remaining = ref(props.seconds);
const running = ref(false);
let intervalId = null;

const display = computed(() => formatSeconds(remaining.value));
// Mockup-Brief 2026-08-28, Designer-Vorschlag Batch 1 Abschnitt 3: Ring fällt mit ablaufender Pause.
const percentRemaining = computed(() => (props.seconds > 0 ? remaining.value / props.seconds : 0));

function tick() {
  remaining.value -= 1;
  if (remaining.value <= 0) {
    remaining.value = 0;
    stop();
    playChime();
    emit("done");
  }
}

function start() {
  if (running.value) return;
  running.value = true;
  intervalId = setInterval(tick, 1000);
}

function stop() {
  running.value = false;
  clearInterval(intervalId);
  intervalId = null;
}

function reset() {
  stop();
  remaining.value = props.seconds;
}

onMounted(start);
onUnmounted(stop);

defineExpose({ start, stop, reset });
</script>

<template>
  <Card class="rest-timer">
    <ProgressRing :percent="percentRemaining" :size="88" :stroke-width="6" color="var(--color-accent)">
      <span class="rest-timer__display">{{ display }}</span>
    </ProgressRing>
    <div class="rest-timer__controls">
      <button type="button" @click="running ? stop() : start()">
        {{ running ? "⏸" : "▶" }}
      </button>
      <button type="button" @click="reset">↺</button>
    </div>
  </Card>
</template>

<style scoped>
.rest-timer {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  padding: var(--space-3);
}

.rest-timer__display {
  font-size: 1.25rem;
  font-variant-numeric: tabular-nums;
}

.rest-timer__controls {
  display: flex;
  gap: var(--space-2);
}

.rest-timer__controls button {
  padding: var(--space-2) var(--space-3);
  border: none;
  border-radius: var(--radius);
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font-size: 1.1rem;
}
</style>
