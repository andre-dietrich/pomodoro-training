<script setup>
// Placeholder (Task 20) - Task 27 fills this with the weekly A/B/rest schedule editor (see design
// spec §3.1 "Was wohin wandert": Wochentyp A/B -> Mehr > Zeitplan als "Krafttag/Volumentag/Ruhetag").
import EmptyState from "../../components/EmptyState.vue";
import { Construction } from "@lucide/vue";
</script>

<template>
  <EmptyState :icon="Construction" :title="$t('common.comingSoon')" />
</template>
