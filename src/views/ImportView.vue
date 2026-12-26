<script setup>
import { computed, ref, shallowRef, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { useProfileStore } from "../stores/profile.js";
import { readBackupCode, restoreBackup } from "../stores/backup.js";
import LoadingSpinner from "../components/LoadingSpinner.vue";
import PageHeader from "../components/PageHeader.vue";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { TriangleAlert } from "@lucide/vue";

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const { toast } = useToast();
const profileStore = useProfileStore();

// shallowRef: IndexedDB kann keine reaktiven Proxies speichern.
const backup = shallowRef(null);
const invalid = ref(false);
const saving = ref(false);
const setCount = computed(() => backup.value?.stores.setLogs?.length ?? 0);

watch(
  () => route.hash,
  async (hash) => {
    backup.value = null;
    invalid.value = false;
    try {
      const result = await readBackupCode(hash.slice(1));
      if (hash === route.hash) backup.value = result;
    } catch {
      if (hash === route.hash) invalid.value = true;
    }
  },
  { immediate: true },
);

async function restore() {
  saving.value = true;
  try {
    await restoreBackup(backup.value);
    // Neu laden statt navigieren: alle Stores, Sprache und Theme starten so mit den neuen Daten.
    location.replace(router.resolve("/").href);
  } catch {
    saving.value = false;
    toast({ title: t("common.saveError"), variant: "destructive" });
  }
}
</script>

<template>
  <div class="mx-auto flex w-full max-w-md flex-col gap-5 p-4">
    <PageHeader :title="$t('import.title')" />
    <Alert v-if="invalid" variant="warning">
      <template #icon><TriangleAlert /></template>
      <AlertDescription>{{ $t("import.invalid") }}</AlertDescription>
    </Alert>
    <LoadingSpinner v-else-if="!backup" />
    <template v-else>
      <p>{{ $t("import.text", { count: setCount }) }}</p>
      <Alert v-if="profileStore.isComplete" variant="warning">
        <template #icon><TriangleAlert /></template>
        <AlertDescription>{{ $t("import.overwrite") }}</AlertDescription>
      </Alert>
      <Button type="button" :disabled="saving" @click="restore">{{ $t("import.confirm") }}</Button>
    </template>
  </div>
</template>
