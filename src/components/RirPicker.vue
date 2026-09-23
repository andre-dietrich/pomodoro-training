<script setup>
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { CircleHelp } from "@lucide/vue";
import { cn } from "@/lib/utils";

// App-Composite (§3.4): RIR-Eingabe als ToggleGroup 0-5 mit Farbrampe, ersetzt das frühere RirHint.vue
// (Task 23 gelöscht) als aktives Eingabeelement statt reiner Anzeige; die Legende lebt im Popover.
// Beschriftung laut §4.8 als Frage ("Wie viele hättest du noch geschafft?"), "RIR" nur als Caption. `targetRir` markiert die
// Zielstufe mit einem Ring, unabhängig davon, ob sie gerade ausgewählt ist - `modelValue` hat
// bewusst keinen Default (null = noch keine Auswahl getroffen).
const props = defineProps({
  modelValue: { type: Number, default: null },
  targetRir: { type: Number, default: null },
});
defineEmits(["update:modelValue"]);

const SCALE = [0, 1, 2, 3, 4, 5];

// 5 (easy) -> green, 0 (at the limit) -> orange. Deliberately stops at hue 30 (orange), never
// reaching the red hues (~0-10) that --color-danger*/Alert critical use for actual pain/medical
// warnings (§16: RIR 0 is a normal, sometimes intended endpoint, not a hazard).
function color(v) {
  return `hsl(${30 + v * 18}, 70%, 42%)`;
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center gap-2">
      <span class="text-sm font-medium">{{ $t("training.rirQuestion") }}</span>
      <span class="metric-label">{{ $t("training.rir") }}</span>
      <Popover>
        <PopoverTrigger as="button" type="button" class="text-muted-foreground" :aria-label="$t('rirPicker.summary')">
          <CircleHelp class="h-4 w-4" aria-hidden="true" />
        </PopoverTrigger>
        <PopoverContent class="w-80 text-sm">
          <p>{{ $t("rirPicker.explanation") }}</p>
          <ul class="mt-2 flex flex-col gap-1 pl-4 list-disc">
            <li v-for="v in SCALE" :key="v">
              <strong>{{ v }}</strong> — {{ $t(`rirPicker.scale.${v}`) }}
            </li>
          </ul>
        </PopoverContent>
      </Popover>
    </div>

    <ToggleGroup
      type="single"
      :model-value="modelValue"
      role="radiogroup"
      :aria-label="$t('training.rir')"
      @update:model-value="(v) => $emit('update:modelValue', v ?? null)"
    >
      <ToggleGroupItem
        v-for="v in SCALE"
        :key="v"
        :value="v"
        :class="
          cn(
            'flex-1 border-transparent data-[state=off]:opacity-55',
            v === targetRir && 'ring-2 ring-offset-2 ring-[var(--color-text)]',
          )
        "
        :style="{ background: color(v), color: '#fff' }"
        :aria-label="`${v} — ${$t(`rirPicker.scale.${v}`)}`"
      >
        {{ v }}
      </ToggleGroupItem>
    </ToggleGroup>
  </div>
</template>
