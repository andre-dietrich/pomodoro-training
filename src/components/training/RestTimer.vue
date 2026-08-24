<script setup>
import { ref, onUnmounted, computed } from "vue";
import { formatSeconds } from "../../domain/timer.js";

const props = defineProps({
  seconds: { type: Number, default: 150 },
});
const emit = defineEmits(["done"]);

const remaining = ref(props.seconds);
const running = ref(false);
let intervalId = null;

const display = computed(() => formatSeconds(remaining.value));

function tick() {
  remaining.value -= 1;
  if (remaining.value <= 0) {
    remaining.value = 0;
    stop();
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

onUnmounted(stop);

defineExpose({ start, stop, reset });
</script>

<template>
  <div class="rest-timer">
    <span class="rest-timer__display">{{ display }}</span>
    <div class="rest-timer__controls">
      <button type="button" @click="running ? stop() : start()">
        {{ running ? "⏸" : "▶" }}
      </button>
      <button type="button" @click="reset">↺</button>
    </div>
  </div>
</template>

<style scoped>
.rest-timer {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  padding: var(--space-3);
  border-radius: var(--radius);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
}

.rest-timer__display {
  font-size: 2rem;
  font-variant-numeric: tabular-nums;
  min-width: 3.5ch;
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
