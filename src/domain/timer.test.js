import { test } from "node:test";
import assert from "node:assert/strict";
import { formatSeconds, getRestSeconds } from "./timer.js";

test("formatSeconds: formatiert Sekunden als MM:SS", () => {
  assert.equal(formatSeconds(0), "0:00");
  assert.equal(formatSeconds(5), "0:05");
  assert.equal(formatSeconds(65), "1:05");
  assert.equal(formatSeconds(180), "3:00");
});

test("getRestSeconds: 150s (2-3 min) fuer schwere Hauptuebungen (§25)", () => {
  assert.equal(getRestSeconds("horizontal_push"), 150);
  assert.equal(getRestSeconds("vertical_pull"), 150);
  assert.equal(getRestSeconds("knee_dominant"), 150);
  assert.equal(getRestSeconds("horizontal_pull"), 150);
  assert.equal(getRestSeconds("hip_hinge"), 150);
  assert.equal(getRestSeconds("vertical_push"), 150);
  assert.equal(getRestSeconds(undefined), 150);
});

test("getRestSeconds: 90s (60-120s) fuer leichte/accessory Uebungen (§25)", () => {
  assert.equal(getRestSeconds("shoulder_accessory"), 90);
  assert.equal(getRestSeconds("core"), 90);
  assert.equal(getRestSeconds("calf"), 90);
});

test("getRestSeconds: ohne Optionen unveraendert 150s Basis (§103)", () => {
  assert.equal(getRestSeconds("horizontal_push", {}), 150);
  assert.equal(getRestSeconds("horizontal_push", { strengthLevel: null, readiness: null }), 150);
});

test("getRestSeconds: untrained/novice verkuerzen auf 120s (§103 Pausen-Mapping)", () => {
  assert.equal(getRestSeconds("horizontal_push", { strengthLevel: "untrained" }), 120);
  assert.equal(getRestSeconds("horizontal_push", { strengthLevel: "novice" }), 120);
});

test("getRestSeconds: intermediate/advanced verlaengern auf 180s (§103 Pausen-Mapping)", () => {
  assert.equal(getRestSeconds("horizontal_push", { strengthLevel: "intermediate" }), 180);
  assert.equal(getRestSeconds("horizontal_push", { strengthLevel: "advanced" }), 180);
});

test("getRestSeconds: Tagesform LOW addiert 30s, gedeckelt bei 180s (§103/§105)", () => {
  assert.equal(getRestSeconds("horizontal_push", { readiness: "LOW" }), 180);
  assert.equal(getRestSeconds("horizontal_push", { strengthLevel: "untrained", readiness: "LOW" }), 150);
  assert.equal(getRestSeconds("horizontal_push", { strengthLevel: "advanced", readiness: "LOW" }), 180);
});

test("getRestSeconds: Accessory bleibt immer 90s, unabhaengig von Kraftlevel/Tagesform (§103)", () => {
  assert.equal(getRestSeconds("core", { strengthLevel: "advanced", readiness: "LOW" }), 90);
  assert.equal(getRestSeconds("shoulder_accessory", { strengthLevel: "untrained" }), 90);
});
