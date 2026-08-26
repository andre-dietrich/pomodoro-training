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
