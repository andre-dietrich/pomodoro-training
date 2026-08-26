import { ACCESSORY_PATTERNS } from "./warmup.js";

export function formatSeconds(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60)
    .toString()
    .padStart(2, "0");
  return `${minutes}:${seconds}`;
}

// §25: 2–3 min (Mittelwert 150 s) bei schweren Arbeitssätzen, 60–120 s (Mittelwert 90 s) bei
// leichten/accessory Übungen. Gleiche Kategorisierung wie in warmup.js (§26: dieselben
// Übungen bekommen dort auch kein Ramp-up).
export function getRestSeconds(movementPattern) {
  return ACCESSORY_PATTERNS.includes(movementPattern) ? 90 : 150;
}
