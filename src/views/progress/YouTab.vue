<script setup>
// Placeholder (Task 20) - Phase 4 fills this with the body-data trends / "Wiegen" sheet (see design
// spec §3.1 "Was wohin wandert").
import EmptyState from "../../components/EmptyState.vue";
import { Construction } from "@lucide/vue";
</script>

<template>
  <EmptyState :icon="Construction" :title="$t('common.comingSoon')" />
</template>
