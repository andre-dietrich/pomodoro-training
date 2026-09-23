import { ACCESSORY_PATTERNS } from "./warmup.js";

export function formatSeconds(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60)
    .toString()
    .padStart(2, "0");
  return `${minutes}:${seconds}`;
}

// §103 Pausen-Mapping: Basis 150s (§25: 2-3 min, Mittelwert 150s), aber je nach Kraftlevel
// verkürzt (untrained/novice -> 120s) oder verlängert (intermediate/advanced -> 180s). Tagesform
// LOW verlängert zusätzlich um 30s (Cap 180s) - siehe §105. Accessory-Übungen (60-120s Rahmen,
// Mittelwert 90s) bleiben davon unberührt und bekommen immer 90s, unabhängig von Kraftlevel/
// Tagesform (§103 "Accessory-Übungen ... bekommen ... immer 90s").
//
// Controller-Entscheidung (Task 12): `prescribeSession` ruft dies IMMER ohne `readiness` auf und
// wendet die Tagesform-Anpassung stattdessen selbst über `applyReadiness` an (das deckt auch den
// Sätze-/RIR-Teil ab) - `readiness` hier ist nur für direkte Aufrufer außerhalb von
// `prescribeSession` gedacht. Nie beides gleichzeitig verwenden, sonst würde LOW doppelt gezählt.
// §25/§105: 180s ist zugleich die längste reguläre Pause (intermediate/advanced) und der Cap für
// die Tagesform-LOW-Verlängerung, hier wie in domain/athlete/readiness.js.
export const MAX_REST_SECONDS = 180;

const REST_SECONDS_BASE = 150;
const REST_SECONDS_SHORT = 120; // untrained/novice
const REST_SECONDS_LONG = MAX_REST_SECONDS; // intermediate/advanced
const REST_SECONDS_ACCESSORY = 90;
const READINESS_LOW_INCREASE = 30;

const SHORT_REST_LEVELS = ["untrained", "novice"];
const LONG_REST_LEVELS = ["intermediate", "advanced"];

export function getRestSeconds(movementPattern, { strengthLevel = null, readiness = null } = {}) {
  if (ACCESSORY_PATTERNS.includes(movementPattern)) return REST_SECONDS_ACCESSORY;

  let seconds = REST_SECONDS_BASE;
  if (SHORT_REST_LEVELS.includes(strengthLevel)) seconds = REST_SECONDS_SHORT;
  else if (LONG_REST_LEVELS.includes(strengthLevel)) seconds = REST_SECONDS_LONG;

  if (readiness === "LOW") seconds = Math.min(seconds + READINESS_LOW_INCREASE, REST_SECONDS_LONG);

  return seconds;
}
