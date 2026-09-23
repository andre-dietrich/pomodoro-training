<script setup>
// Spec Phase 4 §4.3 "Du" (Athletenmodell): dominante Körpergewichts-Karte (7-Tage-Mittel + Trend +
// BMI + "Wiegen"), "Kraftniveau" je Bewegungsmuster, "Trainingsalter", "Tagesform heute" und eine
// tippbare "Profil"-Karte - alles aus `athleteStore.profile` (README §103) bzw. `profileStore.data`
// (die editierbare Baseline, bewusst getrennt von der gemessenen/getrackten Körpermasse oben).
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { Scale, Sun, BatteryLow, ChevronRight } from "@lucide/vue";
import { useAthleteStore } from "../../stores/athlete.js";
import { useProfileStore } from "../../stores/profile.js";
import { useTrainingLogStore } from "../../stores/trainingLog.js";
import { toLocalDateString } from "../../domain/date.js";
import { formatKg, formatDelta, formatDate, formatDecimal } from "@/lib/format.js";
import KpiValue from "../../components/KpiValue.vue";
import StatTile from "../../components/StatTile.vue";
import SettingsRow from "../../components/SettingsRow.vue";
import EmptyState from "../../components/EmptyState.vue";
import StrengthLevelRow from "../../components/progress/StrengthLevelRow.vue";
import WeighInSheet from "../../components/progress/WeighInSheet.vue";
import ProfileEditSheet from "../../components/progress/ProfileEditSheet.vue";
import RecoveryCheckInSheet from "../../components/training/RecoveryCheckInSheet.vue";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";

// §103: die sechs Muster mit hinterlegtem Kraftstandard, in fester Anzeigereihenfolge - Muster ohne
// `strength.byPattern[p]` (noch nie trainiert) werden übersprungen, nicht als leer angezeigt.
const PATTERN_ORDER = [
  "horizontal_push",
  "vertical_push",
  "horizontal_pull",
  "vertical_pull",
  "knee_dominant",
  "hip_hinge",
];
// §35.3: reguläre Trainingssessions (wie trainingStatus.js) zählen als "Einheit".
const TRAINING_DAY_TYPES = ["A", "B", "deload"];

const { t, locale } = useI18n();
const athleteStore = useAthleteStore();
const profileStore = useProfileStore();
const trainingLog = useTrainingLogStore();

const loading = ref(true);
const weighInOpen = ref(false);
const profileEditOpen = ref(false);
const checkInOpen = ref(false);

onMounted(async () => {
  try {
    await athleteStore.ensure();
  } finally {
    loading.value = false;
  }
});

const athlete = computed(() => athleteStore.profile);

// ---- 1. Körpergewicht -----------------------------------------------------------------------

// formatKg liefert "78,4 kg" - KpiValue zeigt Zahl/Einheit getrennt (Einheit kleiner), wie
// TodayView.vue's kgNumber().
function kgNumber(kg) {
  return formatKg(kg, locale.value).replace(/\s*kg$/, "");
}

// §70/§103 (Review-Fund Task 25, aus dem Empty-State-Screenshot): `body.massKg` löst fast immer über
// die Onboarding-Baseline auf (profil.body_mass_kg ist Pflicht), auch ohne eine einzige Messung -
// die "beide null"-Lesart aus der ASCII-Spec ist für ein Profil mit Baseline nie erreichbar. Die
// Karte ist "leer" (kein 7-Tage-Mittel, kein Delta), sobald noch keine echte Messung existiert -
// die dominante Zahl zeigt dann "—" (massNumber) UND den CTA gemeinsam, statt widersprüchlich nur
// eines von beidem.
const isBodyEmpty = computed(() => athlete.value.body.mass7dAvgKg == null);
const massNumber = computed(() => (athlete.value.body.mass7dAvgKg != null ? kgNumber(athlete.value.body.mass7dAvgKg) : "—"));
const trendDeltaText = computed(() =>
  athlete.value.body.trendKgPerWeek != null ? formatDelta(athlete.value.body.trendKgPerWeek, locale.value, "kg/Wo") : null,
);
const bmiText = computed(() =>
  athlete.value.body.bmi != null ? t("athlete.body.bmiLabel", { value: formatDecimal(athlete.value.body.bmi, locale.value, { decimals: 1 }) }) : null,
);
const staleText = computed(() => {
  if (athlete.value.body.massStaleDays == null || athlete.value.body.massStaleDays <= 1) return null;
  const asOf = new Date(`${athlete.value.body.massAsOf}T00:00:00`);
  return t("athlete.body.staleAsOf", { date: formatDate(asOf, locale.value, { style: "short" }) });
});

// ---- 2. Kraftniveau ---------------------------------------------------------------------------

const patternRows = computed(() =>
  PATTERN_ORDER.filter((pattern) => athlete.value.strength.byPattern[pattern]).map((pattern) => {
    const entry = athlete.value.strength.byPattern[pattern];
    return { pattern, entry, exerciseState: athlete.value.strength.byExercise[entry.sourceExerciseId] ?? null };
  }),
);

// ---- 3. Trainingsalter ------------------------------------------------------------------------

const trainingAgeWeeks = computed(() => athlete.value.trainingStatus.trainingAgeWeeks);
const trainingAgeText = computed(() =>
  trainingAgeWeeks.value >= 8
    ? t("athlete.trainingAge.months", { n: Math.round(trainingAgeWeeks.value / 4.345) }, Math.round(trainingAgeWeeks.value / 4.345))
    : t("athlete.trainingAge.weeks", { n: trainingAgeWeeks.value }, trainingAgeWeeks.value),
);
const firstTrainingDateText = computed(() => {
  const dateStr = athlete.value.trainingStatus.firstTrainingDate;
  return dateStr != null ? formatDate(new Date(`${dateStr}T00:00:00`), locale.value, { style: "medium" }) : null;
});
const sessionsCount = computed(
  () => trainingLog.sessions.filter((s) => s.completed && TRAINING_DAY_TYPES.includes(s.day_type)).length,
);
const sessionsLast7dText = computed(() =>
  t("athlete.trainingAge.sessionsThisWeek", { n: athlete.value.trainingStatus.sessionsLast7d }),
);

// ---- 4. Tagesform heute -------------------------------------------------------------------------

const readinessIcon = computed(() => ({ NORMAL: Sun, LOW: BatteryLow, UNKNOWN: null })[athlete.value.readiness.score]);
const readinessText = computed(() => t(`athlete.readiness.${athlete.value.readiness.score.toLowerCase()}`));
const todayDateStr = toLocalDateString(new Date());
const todayRecoveryLog = computed(() => trainingLog.todayRecoveryLog(todayDateStr));

async function saveRecoveryLog(record) {
  await trainingLog.saveRecoveryLog(record);
}

// ---- 5. Profil ------------------------------------------------------------------------------

// Bewusst `profileStore.data` statt `athlete.static` (die fortgeschriebene, abgeleitete Alters-
// projektion, README §103) - diese Karte zeigt/editiert die tatsächlich gespeicherte Baseline.
const profileData = computed(() => profileStore.data ?? {});
const ageValue = computed(() =>
  profileData.value.age != null
    ? t("athlete.profile.years", { n: profileData.value.age }, profileData.value.age)
    : "—",
);
const heightValue = computed(() => (profileData.value.height_cm != null ? `${profileData.value.height_cm} cm` : "—"));
const weightValue = computed(() =>
  profileData.value.body_mass_kg != null ? formatKg(profileData.value.body_mass_kg, locale.value) : "—",
);
const goalValue = computed(() =>
  profileData.value.primary_goal ? t(`onboarding.profile.goalOptions.${profileData.value.primary_goal}`) : "—",
);
const experienceValue = computed(() =>
  profileData.value.training_experience
    ? t(`onboarding.profile.experienceOptions.${profileData.value.training_experience}`)
    : "—",
);
</script>

<template>
  <div class="flex flex-col gap-5">
    <template v-if="loading">
      <Skeleton class="h-36 w-full rounded-xl" />
      <Skeleton class="h-48 w-full rounded-xl" />
      <div class="grid grid-cols-2 gap-2">
        <Skeleton class="h-20 rounded-xl" />
        <Skeleton class="h-20 rounded-xl" />
      </div>
      <Skeleton class="h-24 w-full rounded-xl" />
      <Skeleton class="h-56 w-full rounded-xl" />
      <span class="sr-only">{{ $t("common.loading") }}</span>
    </template>

    <template v-else>
      <!-- 1. Körpergewicht -->
      <Card>
        <CardContent class="flex items-end justify-between gap-3 p-4">
          <div class="flex min-w-0 flex-col gap-1">
            <KpiValue :value="massNumber" unit="kg" />
            <div class="flex flex-wrap items-center gap-2">
              <Badge v-if="trendDeltaText" variant="secondary">{{ trendDeltaText }}</Badge>
              <span v-if="bmiText" class="text-sm text-muted-foreground">{{ bmiText }}</span>
            </div>
            <span v-if="staleText" class="text-xs text-muted-foreground">{{ staleText }}</span>
            <span v-if="isBodyEmpty" class="text-sm text-muted-foreground">{{ $t("athlete.body.emptyCta") }}</span>
          </div>
          <Button type="button" variant="secondary" size="sm" class="shrink-0 gap-1.5" @click="weighInOpen = true">
            <Scale class="h-4 w-4" aria-hidden="true" />
            {{ $t("athlete.body.weighInButton") }}
          </Button>
        </CardContent>
      </Card>

      <!-- 2. Kraftniveau -->
      <Card>
        <CardContent class="flex flex-col gap-1 p-4">
          <h2 class="mb-1 text-sm font-semibold text-muted-foreground">{{ $t("athlete.strength.title") }}</h2>
          <EmptyState v-if="patternRows.length === 0" :title="$t('athlete.strength.empty')" />
          <StrengthLevelRow
            v-for="row in patternRows"
            :key="row.pattern"
            :pattern="row.pattern"
            :entry="row.entry"
            :exercise-state="row.exerciseState"
            :sex="athlete.static.sex"
            :age="athlete.static.age"
          />
        </CardContent>
      </Card>

      <!-- 3. Trainingsalter -->
      <div class="grid grid-cols-2 gap-2">
        <StatTile
          :label="$t('athlete.trainingAge.title')"
          :value="trainingAgeText"
          :delta-text="firstTrainingDateText"
        />
        <StatTile
          :label="$t('athlete.trainingAge.sessionsLabel')"
          :value="sessionsCount"
          :delta-text="sessionsLast7dText"
        />
      </div>

      <!-- 4. Tagesform heute -->
      <Card>
        <CardContent class="flex flex-col gap-2 p-4">
          <h2 class="text-sm font-semibold text-muted-foreground">{{ $t("athlete.readiness.title") }}</h2>
          <div class="flex items-center gap-3">
            <component :is="readinessIcon" v-if="readinessIcon" class="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
            <span class="flex-1 text-base font-medium">{{ readinessText }}</span>
            <Button
              v-if="athlete.readiness.score === 'UNKNOWN'"
              type="button"
              variant="secondary"
              size="sm"
              @click="checkInOpen = true"
            >
              {{ $t("today.checkIn.button") }}
            </Button>
          </div>
          <ul
            v-if="athlete.readiness.score === 'LOW' && athlete.readiness.reasons.length > 0"
            class="flex flex-col gap-0.5 pl-9 text-sm text-muted-foreground"
          >
            <li v-for="reason in athlete.readiness.reasons" :key="reason">{{ $t(reason) }}</li>
          </ul>
        </CardContent>
      </Card>

      <!-- 5. Profil -->
      <Card>
        <button type="button" class="flex w-full flex-col gap-2 p-4 text-left" @click="profileEditOpen = true">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-sm font-semibold text-muted-foreground">{{ $t("athlete.profile.title") }}</h2>
            <ChevronRight class="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </div>
          <div class="flex flex-col">
            <SettingsRow :label="$t('athlete.profile.age')" :value="ageValue" />
            <Separator />
            <SettingsRow :label="$t('athlete.profile.height')" :value="heightValue" />
            <Separator />
            <SettingsRow :label="$t('athlete.profile.weight')" :value="weightValue" />
            <Separator />
            <SettingsRow :label="$t('athlete.profile.goal')" :value="goalValue" />
            <Separator />
            <SettingsRow :label="$t('athlete.profile.experience')" :value="experienceValue" />
          </div>
        </button>
      </Card>
    </template>

    <WeighInSheet v-model:open="weighInOpen" />
    <ProfileEditSheet v-model:open="profileEditOpen" />
    <RecoveryCheckInSheet
      v-model:open="checkInOpen"
      :date="todayDateStr"
      :initial-record="todayRecoveryLog"
      @save="saveRecoveryLog"
    />
  </div>
</template>
