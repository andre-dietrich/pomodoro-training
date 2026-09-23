<script setup>
// Task 20 (Spec §3.1): Fortschritt is now a shell - PageHeader + a segmented Tabs bar bound to the
// active child route, with the actual content rendered by the nested /progress/{overview,you,
// forecast,history} routes below (see src/router/index.js). Tab content itself moved unchanged into
// views/progress/HistoryTab.vue (the former ProgressView.vue body); Overview/You/Forecast are
// placeholders until later tasks fill them in.
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import PageHeader from "../components/PageHeader.vue";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const PROGRESS_TABS = [
  { value: "overview", to: "/progress/overview", labelKey: "progress.tabs.overview" },
  { value: "you", to: "/progress/you", labelKey: "progress.tabs.you" },
  { value: "forecast", to: "/progress/forecast", labelKey: "progress.tabs.forecast" },
  { value: "history", to: "/progress/history", labelKey: "progress.tabs.history" },
];

const route = useRoute();
const router = useRouter();

const activeTab = computed(
  () => PROGRESS_TABS.find((tab) => route.path.startsWith(tab.to))?.value ?? "overview",
);

function onTabChange(value) {
  const tab = PROGRESS_TABS.find((t) => t.value === value);
  if (tab) router.push(tab.to);
}
</script>

<template>
  <PageHeader :title="$t('nav.progress')" />

  <Tabs :model-value="activeTab" @update:model-value="onTabChange">
    <TabsList variant="segmented" class="mt-3" :aria-label="$t('nav.progress')">
      <TabsTrigger
        v-for="tab in PROGRESS_TABS"
        :key="tab.value"
        :value="tab.value"
        class="px-1 text-xs sm:text-sm"
      >
        {{ $t(tab.labelKey) }}
      </TabsTrigger>
    </TabsList>
  </Tabs>

  <router-view />
</template>
