<script setup>
import { computed, reactive, watch } from "vue";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Switch } from "@/components/ui/switch";
import {
  NumberField,
  NumberFieldContent,
  NumberFieldInput,
  NumberFieldDecrement,
  NumberFieldIncrement,
} from "@/components/ui/number-field";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown } from "@lucide/vue";

// Spec Phase 4 §4.6 step 4 "Ausrüstung": multi-select chips (ToggleGroup type="multiple") instead of
// Toggle buttons wired one-by-one, dumbbell details tucked into a Collapsible instead of always being
// shown. `embedded` (Task 27) is unchanged: true when this step is reused standalone outside the
// onboarding flow (views/more/EquipmentView.vue) - suppresses the step's own <h1> AND, new in this
// task, is also what decides whether the step renders its OWN "Weiter" button. Inside the 5-step
// onboarding flow (embedded=false) OnboardingView.vue's sticky bottom button is the only navigation
// control, so this component just streams its current state via update:modelValue/update:valid;
// standalone (embedded=true) there's no such external button, so the step still needs its own.
// The v-model object shape (form.<key>.available, form.dumbbells.{adjustable,minimum_kg_each,
// maximum_kg_each,increment_kg}) is unchanged so equipmentStore.save() keeps working as before.
const props = defineProps({
  modelValue: { type: Object, required: true },
  embedded: { type: Boolean, default: false },
});
const emit = defineEmits(["update:modelValue", "update:valid", "next"]);

const form = reactive({
  dumbbells: { available: true, adjustable: true, minimum_kg_each: 2, maximum_kg_each: 30, increment_kg: 1 },
  bench: { available: true },
  pullup_bar: { available: true },
  resistance_bands: { available: false },
  weighted_vest: { available: false },
  backpack_loading: { available: false },
  ...props.modelValue,
});

const EQUIPMENT_ITEMS = [
  { key: "dumbbells", labelKey: "dumbbellsAvailable" },
  { key: "bench", labelKey: "bench" },
  { key: "pullup_bar", labelKey: "pullupBar" },
  { key: "resistance_bands", labelKey: "resistanceBands" },
  { key: "weighted_vest", labelKey: "weightedVest" },
  { key: "backpack_loading", labelKey: "backpackLoading" },
];

const selectedKeys = computed({
  get: () => EQUIPMENT_ITEMS.filter((item) => form[item.key].available).map((item) => item.key),
  set: (keys) => {
    for (const item of EQUIPMENT_ITEMS) form[item.key].available = keys.includes(item.key);
  },
});

watch(form, () => emit("update:modelValue", { ...form }), { immediate: true, deep: true });

const valid = computed(
  () =>
    !form.dumbbells.available ||
    (form.dumbbells.minimum_kg_each > 0 &&
      form.dumbbells.increment_kg > 0 &&
      form.dumbbells.maximum_kg_each >= form.dumbbells.minimum_kg_each),
);
watch(valid, (v) => emit("update:valid", v), { immediate: true });

function submit() {
  emit("next", { ...form });
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <h1 v-if="!embedded">{{ $t("onboarding.steps.equipment.title") }}</h1>

    <ToggleGroup
      type="multiple"
      variant="chip"
      class="flex flex-wrap justify-start"
      :model-value="selectedKeys"
      @update:model-value="(v) => (selectedKeys = v ?? [])"
    >
      <ToggleGroupItem v-for="item in EQUIPMENT_ITEMS" :key="item.key" :value="item.key">
        {{ $t(`onboarding.steps.equipment.${item.labelKey}`) }}
      </ToggleGroupItem>
    </ToggleGroup>

    <Collapsible v-if="form.dumbbells.available" :default-open="true">
      <CollapsibleTrigger
        class="flex min-h-11 w-full items-center justify-between gap-2 rounded-md border border-input px-3 text-sm font-medium [&[data-state=open]>svg]:rotate-180"
      >
        {{ $t("onboarding.steps.equipment.dumbbellDetails") }}
        <ChevronDown class="h-4 w-4 shrink-0 transition-transform" aria-hidden="true" />
      </CollapsibleTrigger>
      <CollapsibleContent class="flex flex-col gap-4 px-1 pt-4">
        <div class="flex min-h-11 items-center justify-between gap-3">
          <span class="text-sm">{{ $t("onboarding.steps.equipment.dumbbellsAdjustable") }}</span>
          <Switch v-model="form.dumbbells.adjustable" :aria-label="$t('onboarding.steps.equipment.dumbbellsAdjustable')" />
        </div>

        <div class="flex flex-col gap-1">
          <label class="metric-label" for="equipment-dumbbells-min">
            {{ $t("onboarding.steps.equipment.dumbbellsMin") }}
          </label>
          <NumberField id="equipment-dumbbells-min" v-model="form.dumbbells.minimum_kg_each" :min="0.5" :step="0.5">
            <NumberFieldContent>
              <NumberFieldDecrement />
              <NumberFieldInput />
              <NumberFieldIncrement />
            </NumberFieldContent>
          </NumberField>
        </div>

        <div class="flex flex-col gap-1">
          <label class="metric-label" for="equipment-dumbbells-max">
            {{ $t("onboarding.steps.equipment.dumbbellsMax") }}
          </label>
          <NumberField id="equipment-dumbbells-max" v-model="form.dumbbells.maximum_kg_each" :min="0.5" :step="0.5">
            <NumberFieldContent>
              <NumberFieldDecrement />
              <NumberFieldInput />
              <NumberFieldIncrement />
            </NumberFieldContent>
          </NumberField>
        </div>

        <div class="flex flex-col gap-1">
          <label class="metric-label" for="equipment-dumbbells-increment">
            {{ $t("onboarding.steps.equipment.dumbbellsIncrement") }}
          </label>
          <NumberField id="equipment-dumbbells-increment" v-model="form.dumbbells.increment_kg" :min="0.5" :step="0.5">
            <NumberFieldContent>
              <NumberFieldDecrement />
              <NumberFieldInput />
              <NumberFieldIncrement />
            </NumberFieldContent>
          </NumberField>
        </div>
      </CollapsibleContent>
    </Collapsible>

    <Button v-if="embedded" type="button" size="lg" class="mt-2 w-full" :disabled="!valid" @click="submit">
      {{ $t("onboarding.next") }}
    </Button>
  </div>
</template>
