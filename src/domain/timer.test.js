import { test } from "node:test";
import assert from "node:assert/strict";
import { formatSeconds } from "./timer.js";

test("formatSeconds: formatiert Sekunden als MM:SS", () => {
  assert.equal(formatSeconds(0), "0:00");
  assert.equal(formatSeconds(5), "0:05");
  assert.equal(formatSeconds(65), "1:05");
  assert.equal(formatSeconds(180), "3:00");
});
