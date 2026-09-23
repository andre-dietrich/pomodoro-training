import { toLocalDateString } from "../date.js";
import { MAX_REST_SECONDS } from "../timer.js";

// README §105 Tagesform-Anpassung (Abschnitt zum Zeitpunkt dieses Tasks noch nicht geschrieben -
// siehe SDD-Plan Task 9), Schwellen aus dem heutigen Recovery-Log (§54 Erholungsmonitoring).
const SLEEP_POOR_MAX = 2;
const FATIGUE_HIGH_MIN = 4;
const SORENESS_HIGH_MIN = 7; // gleiche Schwelle wie die Deload-Logik (§55)
const JOINT_PAIN_HIGH_MIN = 5; // §56 Schmerzlogik: Pain >=5 -> Übung abbrechen
const FATIGUE_TREND_MIN_COUNT = 2;
const RECENT_LOGS_WINDOW = 3;

function isRecent(log, todayStr) {
  return log.date <= todayStr;
}

function sortByDateDesc(logs) {
  return [...logs].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

// README §105: Tagesform aus dem heutigen Recovery-Log plus den letzten 3 Logs (§54: "es geht um
// Trends", nicht um einen einzelnen schlechten Morgen). Ohne heutigen Log ist keine Aussage
// möglich - Score bleibt UNKNOWN, nie LOW/NORMAL geraten. Der Score kennt bewusst kein "HIGH"
// (§105 "kein HIGH", vgl. §67 keine tägliche Maximaltestung/§79 Workload Guardrail).
export function getReadiness({ recoveryLogs, now }) {
  const todayStr = toLocalDateString(now);
  const todayLog = recoveryLogs.find((log) => log.date === todayStr) ?? null;

  if (!todayLog) {
    return { score: "UNKNOWN", todayLogged: false, reasons: [] };
  }

  const reasons = [];

  if (todayLog.sleep_quality_1_to_5 <= SLEEP_POOR_MAX && todayLog.general_fatigue_1_to_5 >= FATIGUE_HIGH_MIN) {
    reasons.push("readiness.reason.poorSleepFatigue");
  }
  if (todayLog.muscle_soreness_0_to_10 >= SORENESS_HIGH_MIN) {
    reasons.push("readiness.reason.soreness");
  }
  if (todayLog.joint_pain_0_to_10 >= JOINT_PAIN_HIGH_MIN) {
    reasons.push("readiness.reason.jointPain");
  }

  const recentLogs = sortByDateDesc(recoveryLogs.filter((log) => isRecent(log, todayStr))).slice(
    0,
    RECENT_LOGS_WINDOW,
  );
  const highFatigueCount = recentLogs.filter((log) => log.general_fatigue_1_to_5 >= FATIGUE_HIGH_MIN).length;
  if (highFatigueCount >= FATIGUE_TREND_MIN_COUNT) {
    reasons.push("readiness.reason.fatigueTrend");
  }

  return { score: reasons.length > 0 ? "LOW" : "NORMAL", todayLogged: true, reasons };
}

const RIR_CAP = 4;
const SETS_FLOOR = 1;
const REST_SECONDS_INCREASE = 30;

// README §105 "Wirkung LOW": rirRange beide Werte +1 (Cap 4), sets -1 (Floor 1), restSeconds +30
// (Cap 180). Nur `score === "LOW"` ändert etwas - NORMAL/UNKNOWN geben eine unveränderte Kopie
// zurück (nie das übergebene Objekt selbst, siehe Test "keine Mutation").
export function applyReadiness(prescription, readiness) {
  if (readiness.score !== "LOW") {
    return { ...prescription };
  }

  const [rirLow, rirHigh] = prescription.rirRange;
  return {
    ...prescription,
    rirRange: [Math.min(rirLow + 1, RIR_CAP), Math.min(rirHigh + 1, RIR_CAP)],
    sets: Math.max(prescription.sets - 1, SETS_FLOOR),
    restSeconds: Math.min(prescription.restSeconds + REST_SECONDS_INCREASE, MAX_REST_SECONDS),
    reasons: [...(prescription.reasons ?? []), ...readiness.reasons],
  };
}
