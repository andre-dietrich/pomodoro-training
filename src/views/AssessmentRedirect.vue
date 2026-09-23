<script setup>
// Tiny wrapper for the /assessment/:kind(baseline|benchmark) route (Task 20, Spec §3.1): resolves
// to the pre-existing BaselineAssistantView/BenchmarkView by route param, so both keep living under
// one route/layout entry until Task 30 replaces them with a real AssessmentView.
import { computed } from "vue";
import { useRoute } from "vue-router";
import BaselineAssistantView from "./BaselineAssistantView.vue";
import BenchmarkView from "./BenchmarkView.vue";

const route = useRoute();
const component = computed(() => (route.params.kind === "benchmark" ? BenchmarkView : BaselineAssistantView));
</script>

<template>
  <component :is="component" />
</template>
