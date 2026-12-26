<script setup>
// Spec Phase 4 §4.5 (Mehr, Rewrite): reine Einstellungs-Liste - Level-Zeile (nur Lesen, keine Writes
// beim Mounten), Training (Zeitplan/Ausrüstung/Benchmark), App (Sprache/Erscheinungsbild/Erinnerungen),
// Daten (Export-/Datenschutz-Sheet), Versions-Fußzeile. Die vorherigen "Ziele"- und "Körperdaten"-
// Sektionen sind entfallen (§3.1): Ziele leben jetzt unter Fortschritt › Prognose, Körperdaten im
// "Wiegen"-Sheet von Fortschritt › Du.
import { computed, ref, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { useSettingsStore } from "../stores/settings.js";
import { useEquipmentStore } from "../stores/equipment.js";
import { useProfileStore } from "../stores/profile.js";
import { useTrainingLogStore } from "../stores/trainingLog.js";
import { useGamificationStore } from "../stores/gamification.js";
import { createBackupCode } from "../stores/backup.js";
import { exportSetLogsToCSV, exportSetLogsToMarkdown, exportToJSON } from "../domain/export.js";
import { getTheme, setTheme } from "../theme.js";
import { formatDate } from "@/lib/format.js";
import { version as APP_VERSION } from "../../package.json";
import PageHeader from "../components/PageHeader.vue";
import SectionHeader from "../components/SectionHeader.vue";
import SettingsRow from "../components/SettingsRow.vue";
import LevelBadge from "../components/gamification/LevelBadge.vue";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { CalendarDays, Dumbbell, Activity, Globe, SunMoon, Monitor, Sun, Moon, Bell, Download, ShieldCheck, TriangleAlert } from "@lucide/vue";

const { t, locale } = useI18n();
const router = useRouter();
const { toast } = useToast();
const settingsStore = useSettingsStore();
const equipmentStore = useEquipmentStore();
const profileStore = useProfileStore();
const trainingLog = useTrainingLogStore();
const gamificationStore = useGamificationStore();

const theme = ref(getTheme());
const notificationPermission = ref(
  typeof Notification === "undefined" ? "unsupported" : Notification.permission,
);
const exportOpen = ref(false);
const shareLink = ref(null);
const privacyOpen = ref(false);

const totalXp = computed(() => gamificationStore.totalXp);
const levelInfo = computed(() => gamificationStore.levelInfo);
const levelProgressPercent = computed(() =>
  Math.min(100, (levelInfo.value.xpIntoLevel / levelInfo.value.xpForNextLevel) * 100),
);

const lastBenchmarkLabel = computed(() => {
  const benchmarks = trainingLog.benchmarks;
  if (benchmarks.length === 0) return t("more.training.noBenchmark");
  const newest = [...benchmarks].sort((a, b) => b.date.localeCompare(a.date))[0];
  return t("more.training.lastBenchmark", {
    date: formatDate(new Date(`${newest.date}T00:00:00`), locale.value),
  });
});

// Nur Lesen (settingsStore.load/trainingLog.load/gamificationStore.load) - keine Schreibzugriffe beim
// Mounten (§4.5 "keine Writes beim Mounten"). equipmentStore/profileStore werden erst beim JSON-Export
// bei Bedarf geladen.
onMounted(async () => {
  await settingsStore.load();
  await trainingLog.load();
  await gamificationStore.load();
});

function setLocale(newLocale) {
  locale.value = newLocale;
  localStorage.setItem("microstrength.locale", newLocale);
}

function changeTheme(newTheme) {
  if (!newTheme) return;
  theme.value = newTheme;
  setTheme(newTheme);
}

async function toggleNotifications(enabled) {
  if (enabled && notificationPermission.value !== "granted") {
    notificationPermission.value = await Notification.requestPermission();
    if (notificationPermission.value !== "granted") return;
  }
  await settingsStore.save({ ...settingsStore.data, notificationsEnabled: enabled });
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

// Der Link entsteht schon beim Öffnen: Safari erlaubt das Kopieren nur direkt im Klick, nicht nach einem await.
async function openExport() {
  exportOpen.value = true;
  shareLink.value = null;
  try {
    const { href } = router.resolve({ path: "/import", hash: `#${await createBackupCode()}` });
    shareLink.value = new URL(href, location.origin).href;
  } catch {
    toast({ title: t("more.export.linkError"), variant: "destructive" });
  }
}

async function copyShareLink() {
  try {
    await navigator.clipboard.writeText(shareLink.value);
    toast({ title: t("more.export.linkCopied"), variant: "success" });
  } catch {
    toast({ title: t("more.export.linkError"), variant: "destructive" });
  }
}

async function exportAs(format) {
  await trainingLog.load();
  const setLogs = trainingLog.setLogs;

  if (format === "csv") {
    downloadFile("pomodoro-training-export.csv", exportSetLogsToCSV(setLogs), "text/csv");
  } else if (format === "md") {
    downloadFile("pomodoro-training-export.md", exportSetLogsToMarkdown(setLogs), "text/markdown");
  } else {
    await Promise.all([equipmentStore.load(), profileStore.load()]);
    const bundle = {
      profile: profileStore.data,
      equipment: equipmentStore.data,
      sessions: trainingLog.sessions,
      setLogs,
      bodyMeasurements: trainingLog.bodyMeasurements,
      benchmarks: trainingLog.benchmarks,
      recoveryLogs: trainingLog.recoveryLogs,
    };
    downloadFile("pomodoro-training-export.json", exportToJSON(bundle), "application/json");
  }
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <PageHeader :title="$t('nav.more')" />

    <Card>
      <router-link to="/progress/you" class="flex items-center gap-3 p-4 text-foreground no-underline">
        <LevelBadge
          :level="levelInfo.level"
          :xp-into-level="levelInfo.xpIntoLevel"
          :xp-for-next-level="levelInfo.xpForNextLevel"
          :size="40"
          :show-track="false"
          class="shrink-0"
        />
        <div class="flex min-w-0 flex-1 flex-col gap-1.5">
          <span class="text-base font-medium">
            {{ $t("gamification.levelSummary", { level: levelInfo.level, xp: totalXp }) }}
          </span>
          <Progress :model-value="levelProgressPercent" class="h-1.5" :aria-label="$t('gamification.levelTitle')" />
        </div>
      </router-link>
    </Card>

    <Card>
      <CardContent class="flex flex-col gap-1 p-4">
        <SectionHeader :title="$t('more.sections.training')" />
        <SettingsRow :icon="CalendarDays" :label="$t('more.training.schedule')" to="/more/schedule" />
        <Separator />
        <SettingsRow :icon="Dumbbell" :label="$t('more.training.equipment')" to="/more/equipment" />
        <Separator />
        <SettingsRow :icon="Activity" :label="$t('benchmark.start')" :value="lastBenchmarkLabel" to="/assessment/benchmark" />
      </CardContent>
    </Card>

    <Card>
      <CardContent class="flex flex-col gap-3 p-4">
        <SectionHeader :title="$t('more.sections.app')" />

        <SettingsRow :icon="Globe" :label="$t('more.settings.language')">
          <Select :model-value="locale" @update:model-value="setLocale">
            <SelectTrigger class="h-9 w-32" :aria-label="$t('more.settings.language')"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="de">Deutsch</SelectItem>
              <SelectItem value="en">English</SelectItem>
            </SelectContent>
          </Select>
        </SettingsRow>
        <Separator />

        <div class="flex flex-col gap-2 py-2">
          <span class="flex items-center gap-3 text-base">
            <SunMoon class="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            {{ $t("more.settings.theme") }}
          </span>
          <ToggleGroup
            type="single"
            variant="chip"
            class="grid grid-cols-3 gap-2"
            :model-value="theme"
            :aria-label="$t('more.settings.theme')"
            @update:model-value="changeTheme"
          >
            <ToggleGroupItem value="system" class="flex items-center justify-center gap-1.5">
              <Monitor class="h-4 w-4" aria-hidden="true" />
              {{ $t("more.settings.themeSystem") }}
            </ToggleGroupItem>
            <ToggleGroupItem value="light" class="flex items-center justify-center gap-1.5">
              <Sun class="h-4 w-4" aria-hidden="true" />
              {{ $t("more.settings.themeLight") }}
            </ToggleGroupItem>
            <ToggleGroupItem value="dark" class="flex items-center justify-center gap-1.5">
              <Moon class="h-4 w-4" aria-hidden="true" />
              {{ $t("more.settings.themeDark") }}
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
        <Separator />

        <template v-if="notificationPermission !== 'unsupported'">
          <SettingsRow :icon="Bell" :label="$t('more.settings.notifications')">
            <Switch
              :model-value="settingsStore.data?.notificationsEnabled === true"
              :aria-label="$t('more.settings.notifications')"
              @update:model-value="toggleNotifications"
            />
          </SettingsRow>
          <Alert v-if="notificationPermission === 'denied'" variant="warning">
            <template #icon><TriangleAlert /></template>
            <AlertDescription>{{ $t("more.settings.notificationsDenied") }}</AlertDescription>
          </Alert>
        </template>
        <p v-else class="text-sm text-muted-foreground">{{ $t("more.settings.notificationsUnsupported") }}</p>
      </CardContent>
    </Card>

    <Card>
      <CardContent class="flex flex-col gap-1 p-4">
        <SectionHeader :title="$t('more.sections.data')" />
        <SettingsRow :icon="Download" :label="$t('more.export.title')" :chevron="true" @click="openExport" />
        <Separator />
        <SettingsRow :icon="ShieldCheck" :label="$t('privacy.title')" :chevron="true" @click="privacyOpen = true" />
      </CardContent>
    </Card>

    <p class="pb-2 text-center text-xs text-muted-foreground">{{ $t("more.footer.version", { version: APP_VERSION }) }}</p>

    <Sheet :open="exportOpen" @update:open="exportOpen = $event">
      <SheetContent side="bottom">
        <SheetHeader class="text-left">
          <SheetTitle>{{ $t("more.export.title") }}</SheetTitle>
          <SheetDescription class="sr-only">{{ $t("more.export.title") }}</SheetDescription>
        </SheetHeader>
        <div class="flex flex-col gap-4">
          <div class="flex flex-col gap-1">
            <Button type="button" class="w-full" :disabled="!shareLink" @click="copyShareLink">{{ $t("more.export.link") }}</Button>
            <p class="text-xs text-muted-foreground">{{ $t("more.export.linkHint") }}</p>
          </div>
          <div class="flex flex-col gap-1">
            <Button type="button" variant="outline" class="w-full" @click="exportAs('csv')">{{ $t("more.export.csv") }}</Button>
            <p class="text-xs text-muted-foreground">{{ $t("more.export.csvHint") }}</p>
          </div>
          <div class="flex flex-col gap-1">
            <Button type="button" variant="outline" class="w-full" @click="exportAs('md')">{{ $t("more.export.markdown") }}</Button>
            <p class="text-xs text-muted-foreground">{{ $t("more.export.markdownHint") }}</p>
          </div>
          <div class="flex flex-col gap-1">
            <Button type="button" variant="outline" class="w-full" @click="exportAs('json')">{{ $t("more.export.json") }}</Button>
            <p class="text-xs text-muted-foreground">{{ $t("more.export.jsonHint") }}</p>
          </div>
        </div>
      </SheetContent>
    </Sheet>

    <Sheet :open="privacyOpen" @update:open="privacyOpen = $event">
      <SheetContent side="bottom">
        <SheetHeader class="text-left">
          <SheetTitle>{{ $t("privacy.title") }}</SheetTitle>
          <SheetDescription class="sr-only">{{ $t("privacy.title") }}</SheetDescription>
        </SheetHeader>
        <p class="text-sm text-muted-foreground">{{ $t("privacy.text") }}</p>
      </SheetContent>
    </Sheet>
  </div>
</template>
