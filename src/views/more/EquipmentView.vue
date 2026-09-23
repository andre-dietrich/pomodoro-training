<script setup>
// Spec Phase 4 §4.5: Ausrüstung als eigene Seite unter Mehr, wiederverwendet EquipmentStep (Task 29
// ersetzt dessen native Controls, hier unverändert übernommen). Gleiches v-model/finish-Muster wie
// OnboardingView.vue: EquipmentStep emitted "update:modelValue" (die editierte Kopie) unmittelbar vor
// "finish" - der lokale `equipment`-Ref hält danach den vollständigen, gespeicherten Stand.
import { ref, onMounted } from "vue";
import { useRouter } from "vue-router";
import { ChevronLeft } from "@lucide/vue";
import { useEquipmentStore } from "../../stores/equipment.js";
import { usePlanStore } from "../../stores/plan.js";
import PageHeader from "../../components/PageHeader.vue";
import EquipmentStep from "../../components/onboarding/EquipmentStep.vue";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "vue-i18n";

const router = useRouter();
const { toast } = useToast();
const { t } = useI18n();
const equipmentStore = useEquipmentStore();
const planStore = usePlanStore();

const equipment = ref({});

onMounted(async () => {
  await equipmentStore.load();
  equipment.value = { ...equipmentStore.data };
});

async function finish() {
  await equipmentStore.save(equipment.value);
  await planStore.loadToday(equipment.value);
  toast({ title: t("common.saved"), variant: "success" });
  router.push("/more");
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <div class="flex items-center gap-2">
      <Button variant="ghost" size="icon" :aria-label="$t('common.back')" @click="router.push('/more')">
        <ChevronLeft class="h-5 w-5" aria-hidden="true" />
      </Button>
      <PageHeader :title="$t('equipment.title')" class="flex-1" />
    </div>

    <EquipmentStep v-model="equipment" @finish="finish" />
  </div>
</template>
