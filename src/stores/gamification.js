import { defineStore } from "pinia";
import { getAll, put } from "../db/index.js";
import { EXERCISES } from "../data/exercises.js";
import { calculateXpEvents, getLevelForXp } from "../domain/gamification.js";
import { toLocalDateString, startOfWeek } from "../domain/date.js";
import { useTrainingLogStore } from "./trainingLog.js";

// Spec §4.2 (done-Phase) / Task 23: XP werden am Ende einer Trainingseinheit vergeben (TrainingView
// nach completeSession), nicht mehr beim Öffnen von "Mehr" - MoreView liest nur noch. Persistenz in
// IndexedDB `xpEvents` (by_date-Index), Dedup-Semantik unverändert aus MoreView.loadGamification():
// calculateXpEvents liefert nur die aktuell zutreffenden Events (Momentaufnahme), dieser Store sorgt
// dafür, dass jedes `type:exercise_id` höchstens einmal je Kalenderwoche (startOfWeek) vergeben wird.
// ponytail: eine gemeinsame Wochensperre für alle Event-Typen statt je Typ einer exakt passenden
// Regel (z.B. "pro Exposition" bei PROGRESSION_CONFIRMED) - einfach und konservativ genug.

// `event.date` is a local "YYYY-MM-DD" string - parsed as LOCAL midnight (not `new Date(str)`, which
// reads a date-only string as UTC and would shift a Monday event into the previous week west of UTC).
function weekOf(dateStr) {
  return toLocalDateString(startOfWeek(new Date(`${dateStr}T00:00:00`)));
}

function dedupKey(event) {
  return `${event.type}:${event.exercise_id ?? ""}`;
}

export const useGamificationStore = defineStore("gamification", {
  state: () => ({
    xpEvents: [],
    loaded: false,
  }),
  getters: {
    totalXp: (state) => state.xpEvents.reduce((sum, event) => sum + event.xp, 0),
    level() {
      return this.levelInfo.level;
    },
    levelInfo() {
      return getLevelForXp(this.totalXp);
    },
  },
  actions: {
    async load() {
      this.xpEvents = await getAll("xpEvents");
      this.loaded = true;
    },
    // `setLogs`/`benchmarks` default to the trainingLog store's arrays (loaded on demand) - explicit
    // overrides exist for tests and for callers that already hold a fresher snapshot.
    async awardPendingXp({ now = new Date(), setLogs, benchmarks } = {}) {
      if (!this.loaded) await this.load();
      if (setLogs === undefined || benchmarks === undefined) {
        const trainingLog = useTrainingLogStore();
        await trainingLog.load();
        setLogs ??= trainingLog.setLogs;
        benchmarks ??= trainingLog.benchmarks;
      }

      const candidates = calculateXpEvents({ setLogs, exercises: EXERCISES, benchmarks, now });
      const currentPeriod = toLocalDateString(startOfWeek(now));
      const awardedThisPeriod = new Set(
        this.xpEvents
          .filter((event) => weekOf(event.date) === currentPeriod)
          .map(dedupKey),
      );

      const awarded = [];
      for (const candidate of candidates) {
        const key = dedupKey(candidate);
        if (awardedThisPeriod.has(key)) continue;

        const record = { id: crypto.randomUUID(), date: toLocalDateString(now), ...candidate };
        await put("xpEvents", record);
        this.xpEvents.push(record);
        awardedThisPeriod.add(key);
        awarded.push(record);
      }
      return awarded;
    },
  },
});
