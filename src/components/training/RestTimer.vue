<script setup>
import { ref, onMounted, onUnmounted, computed } from "vue";
import { formatSeconds } from "../../domain/timer.js";
import { playChime } from "../../sound.js";
import ProgressRing from "../ProgressRing.vue";
import { Button } from "@/components/ui/button";
import { Pause, Play } from "@lucide/vue";

// Spec §4.2 rest phase: the ring (180 px) with the countdown is the dominant element, below it the
// optional "next set" line, then Pause/Play, "+30 s" and "Überspringen". The last 5 s switch the ring
// to the streak colour; the chime plays only when the countdown actually runs out (not on skip).
const EXTEND_SECONDS = 30;
const FINAL_SECONDS = 5;

const props = defineProps({
  seconds: { type: Number, default: 150 },
  // Already formatted "Nächster Satz · 20 kg × 8–12" line - null hides it.
  nextSetText: { type: String, default: null },
});
const emit = defineEmits(["done"]);

const remaining = ref(props.seconds);
// Ring denominator - grows with "+30 s" so the ring doesn't jump past full.
const total = ref(props.seconds);
const running = ref(false);
let intervalId = null;

const display = computed(() => formatSeconds(remaining.value));
const percentRemaining = computed(() => (total.value > 0 ? remaining.value / total.value : 0));
const ringColor = computed(() =>
  remaining.value <= FINAL_SECONDS ? "var(--color-streak)" : "var(--color-accent)",
);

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

function extend() {
  remaining.value += EXTEND_SECONDS;
  total.value += EXTEND_SECONDS;
}

function skip() {
  stop();
  emit("done");
}

onMounted(start);
onUnmounted(stop);

defineExpose({ start, stop });
</script>

<template>
  <div class="flex flex-col items-center gap-5 py-4">
    <ProgressRing :percent="percentRemaining" :size="180" :stroke-width="10" :color="ringColor">
      <span class="metric-value text-2xl" role="timer" aria-live="off">{{ display }}</span>
    </ProgressRing>

    <p v-if="nextSetText" class="metric-value text-base font-medium">{{ nextSetText }}</p>

    <div class="flex items-center gap-3">
      <Button
        type="button"
        size="icon-lg"
        variant="outline"
        :aria-label="$t(running ? 'training.pause' : 'training.resume')"
        @click="running ? stop() : start()"
      >
        <Pause v-if="running" aria-hidden="true" />
        <Play v-else aria-hidden="true" />
      </Button>
      <Button type="button" variant="outline" @click="extend">{{ $t("training.rest.plus30") }}</Button>
      <Button type="button" variant="ghost" @click="skip">{{ $t("training.rest.skip") }}</Button>
    </div>
  </div>
</template>
