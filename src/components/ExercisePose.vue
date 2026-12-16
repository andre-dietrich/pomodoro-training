<script setup>
import { computed } from "vue";
import { getPose } from "../data/exercisePoses.js";

const props = defineProps({
  exercise: { type: Object, required: true },
  variation: Object,
  target: Boolean,
  sex: String,
  thumbnail: Boolean,
});

const pose = computed(() => getPose(props.exercise, props.variation, props.target));

// Each segment is drawn along its local y-axis. Scaling the length alone keeps
// the contours the same width when a limb points towards the viewer.
function segment([x, y], [endX, endY], length) {
  const angle = (Math.atan2(x - endX, endY - y) * 180) / Math.PI;
  return `translate(${x} ${y}) rotate(${angle}) scale(1 ${Math.hypot(endX - x, endY - y) / length})`;
}

function at([x, y, angle = 0]) {
  return `translate(${x} ${y}) rotate(${angle})`;
}
</script>

<template>
  <svg
    :viewBox="pose.box"
    aria-hidden="true"
    focusable="false"
    fill="none"
    stroke="#192e42"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path v-if="pose.floor" :d="pose.floor" stroke="#a2afbf" />
    <g v-for="([x, y, w, h], i) in pose.supports" :key="i" fill="#d2dde8">
      <path v-if="h > 22" :d="`M${x + 5} ${y + 8}v${h - 8}h5v-${h - 8} M${x + w - 10} ${y + 8}v${h - 8}h5v-${h - 8}`" />
      <rect :x="x" :y="y" :width="w" :height="h > 22 ? 9 : h" rx="2" />
    </g>
    <g v-for="(part, index) in pose.parts" :key="index" :fill="part.far ? '#cedae5' : '#fdfefe'">
      <template v-if="part.type === 'leg'">
        <g :transform="at(part.foot) + (part.foot[3] === -1 ? ' scale(-1 1)' : '')">
          <path d="M-5 -3H4L8 2Q11 4 17 5Q21 6 20 10H-6Q-8 7 -5 -3Z" />
          <path d="M-6 7H19M5 3l3 -2" stroke-width="1.2" />
        </g>
        <path
          :transform="segment(part.knee, part.foot, 52)"
          d="M-6 -1Q-10 11 -7 22Q-4 34 -4 50Q0 54 4 50L6 13Q8 4 6 -1Z"
        />
        <g :transform="segment(part.hip, part.knee, 52)">
          <path d="M-11 0Q-13 15 -7 43L-6 53Q-1 60 6 54Q8 48 7 44Q14 15 11 0Z" />
          <path fill="#253e55" d="M-12 -4Q-15 6 -12 23L11 25Q15 6 11 -4Z" />
          <path d="M-8 2L-9 19" stroke="#8ba4ba" stroke-width="1.5" />
        </g>
      </template>
      <template v-else-if="part.type === 'body'">
        <g :transform="segment(part.shoulder, part.hip, 66)">
          <path d="M-6 -24H6L7 0H-7Z" />
          <path fill="#253e55" :d="part.front ? 'M-19 53H19L21 72Q0 78 -21 72Z' : 'M-13 51H12L12 72Q-20 84 -13 51Z'" />
          <path
            fill="#89dfcf"
            :d="
              part.front
                ? 'M-6 -6Q0 3 6 -6L22 -2Q29 4 23 21L17 43L19 58Q0 62 -19 58L-17 43L-23 21Q-29 4 -22 -2Z'
                : 'M-6 -7L6 -7Q13 -2 14 12L11 40L14 58Q0 61 -14 58Q-10 40 -14 24Q-19 1 -6 -7Z'
            "
          />
          <path
            :d="part.front ? 'M-17 29L-13 44L-14 54M-10 54H13' : 'M-10 23Q-6 43 -9 54H9'"
            fill="none"
            stroke="#328c86"
            stroke-width="1.4"
          />
        </g>
        <g :transform="at(part.head)">
          <circle v-if="sex === 'female'" cx="-11" cy="-10" r="6.5" fill="#253e55" />
          <path
            :d="
              part.front
                ? 'M-11 -3Q-12 -15 0 -15Q12 -15 11 -3L10 6Q6 15 0 15Q-6 15 -10 6Z'
                : 'M-10 5Q-16 -14 0 -15Q12 -15 11 -3L14 3L11 4L10 12Q4 16 -3 12Z'
            "
          />
          <path
            fill="#253e55"
            :d="
              part.front
                ? 'M-11 1Q-16 -16 0 -16Q15 -16 11 1L7 -7Q0 -4 -7 -7Z'
                : 'M-9 7Q-19 -14 -3 -16Q6 -18 12 -9L2 -6L0 0Q-5 -4 -4 4Z'
            "
          />
        </g>
      </template>
      <template v-else-if="part.type === 'arm'">
        <path
          :transform="segment(part.shoulder, part.elbow, 36)"
          d="M-7 0C-7 -10 7 -10 7 0Q9 12 5 32Q5 40 0 40Q-6 40 -5 33Q-9 8 -7 0Z"
        />
        <path :transform="segment(part.elbow, part.hand, 35)" d="M-5 0Q-9 7 -4 24L-3.5 34H3.5L6 11Q7 6 5 0" />
        <g :transform="at(part.hand)">
          <path v-if="part.grip === 'palm'" d="M-4 -1H3L7 2L15 3L16 6H-4Z" />
          <rect v-else x="-5" y="-5" width="10" height="11" rx="3" />
          <g v-if="part.grip === 'weight'" fill="#647b91">
            <path d="M-9 0H-5M5 0H9" stroke-width="4" />
            <rect x="-14" y="-9" width="6" height="18" rx="1.5" />
            <rect x="8" y="-9" width="6" height="18" rx="1.5" />
          </g>
          <g v-else-if="part.grip === 'disc'">
            <circle r="10" fill="#647b91" />
            <circle r="4" fill="#d2dde8" />
          </g>
        </g>
      </template>
      <g v-else-if="part.type === 'back'" :transform="at(part.point)">
        <path d="M-19 44L-21 75Q-7 81 0 74Q9 81 21 75L19 44Z" fill="#253e55" />
        <path d="M-6 -6Q0 -2 6 -6Q34 -9 24 17L18 41L20 58Q0 62 -20 58L-18 41L-24 17Q-34 -9 -6 -6Z" fill="#89dfcf" />
        <path d="M-16 21L-13 48M16 21L13 48" stroke="#328c86" fill="none" />
        <ellipse cy="-11" rx="13" ry="15" fill="#253e55" />
        <circle v-if="sex === 'female'" cy="1" r="7" fill="#253e55" />
      </g>
      <path v-else-if="part.type === 'bar'" :d="part.d" stroke-width="5" />
      <path v-else-if="part.type === 'band'" :d="part.d" :stroke-width="part.width" stroke="#956115" fill="none" />
      <g v-else-if="part.type === 'goblet'" :transform="at(part.point)" fill="#647b91">
        <rect x="-3" y="0" width="6" height="23" />
        <rect x="-12" y="-6" width="24" height="8" rx="2" />
        <rect x="-12" y="20" width="24" height="8" rx="2" />
      </g>
    </g>
    <g v-if="target && !thumbnail" stroke="#087467" stroke-width="3.5">
      <path v-if="pose.guide" :d="pose.guide" stroke-width="2" stroke-dasharray="4 5" />
      <g v-for="([path, x, y, angle], i) in pose.arrows" :key="i">
        <path :d="path" />
        <path :transform="at([x, y, angle])" d="M-7 9L0 0L7 9" />
      </g>
    </g>
  </svg>
</template>
