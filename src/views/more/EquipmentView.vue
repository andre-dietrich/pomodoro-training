<script setup>
// Spec Phase 4 §4.5: Ausrüstung als eigene Seite unter Mehr, wiederverwendet EquipmentStep (Task 29
// ersetzt dessen native Controls durch ToggleGroup/Switch/NumberField/Collapsible). Gleiches
// v-model/finish-Muster wie zuvor: EquipmentStep emitted "update:modelValue" (die editierte Kopie)
// laufend, dazu jetzt "next" statt "finish" (Task 29: der Onboarding-Flow braucht dasselbe Event für
// sein eigenes sticky "Weiter", der Name gilt deshalb einheitlich für beide Verwendungen) - der
// lokale `equipment`-Ref hält danach den vollständigen, gespeicherten Stand.
import { ref, onMounted } from "vue";
import { useRouter } from "vue-router";
import { ChevronLeft } from "@lucide/vue";
import { useEquipmentStore } from "../../stores/equipment.js";
import { usePlanStore } from "../../stores/plan.js";
import PageHeader from "../../components/PageHeader.vue";
import EquipmentStep from "../../components/onboarding/EquipmentStep.vue";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "vue-i18n";

const router = useRouter();
const { toast } = useToast();
const { t } = useI18n();
const equipmentStore = useEquipmentStore();
const planStore = usePlanStore();

const loading = ref(true);
const equipment = ref({});

// Review fix round 1: `{ ...equipmentStore.data }` is a shallow copy - the nested `dumbbells`
// object (adjustable/min/max/increment) stayed the SAME reactive object, so editing it in
// EquipmentStep mutated equipmentStore.data live, before Save. A JSON round-trip (same technique
// the db layer's put() already uses to strip Vue reactivity before IndexedDB's structured clone) gives a
// real deep copy instead - equipment.value is now fully independent of the store until finish().
onMounted(async () => {
  await equipmentStore.load();
  equipment.value = JSON.parse(JSON.stringify(equipmentStore.data));
  loading.value = false;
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

    <template v-if="loading">
      <Skeleton class="h-8 w-40" />
      <Skeleton class="h-11 w-full rounded-full" />
      <Skeleton class="h-11 w-full rounded-full" />
      <Skeleton class="h-40 w-full rounded-xl" />
      <span class="sr-only">{{ $t("common.loading") }}</span>
    </template>
    <EquipmentStep v-else v-model="equipment" :embedded="true" @next="finish" />
  </div>
</template>
