import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

// Spec 2026-09-23-athlete-model-projections-ui-design.md, Phase 5 (i18n-Sweep): de.json/en.json
// (and exercises.de.json/exercises.en.json) must stay in lockstep - a key added to one locale and
// forgotten in the other silently falls back (fallbackLocale: "en", see i18n/index.js) instead of
// failing loudly. Reads the JSON files directly (no Vue/vue-i18n import) so this test has no
// dependency on a DOM/localStorage/navigator environment.
const dir = path.dirname(fileURLToPath(import.meta.url));

function readJson(name) {
  return JSON.parse(readFileSync(path.join(dir, name), "utf8"));
}

function leafPaths(obj, prefix = "") {
  const out = [];
  for (const [key, value] of Object.entries(obj)) {
    const p = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      out.push(...leafPaths(value, p));
    } else {
      out.push(p);
    }
  }
  return out;
}

function assertSameKeySets(a, b, labelA, labelB) {
  const keysA = new Set(leafPaths(a));
  const keysB = new Set(leafPaths(b));
  const onlyInA = [...keysA].filter((k) => !keysB.has(k)).sort();
  const onlyInB = [...keysB].filter((k) => !keysA.has(k)).sort();
  assert.deepEqual(onlyInA, [], `nur in ${labelA}, fehlt in ${labelB}`);
  assert.deepEqual(onlyInB, [], `nur in ${labelB}, fehlt in ${labelA}`);
}

function assertNoEmptyStringValues(obj, label) {
  const empty = leafPaths(obj).filter((key) => {
    const value = key.split(".").reduce((o, k) => o[k], obj);
    return value === "";
  });
  assert.deepEqual(empty, [], `${label} enthält leere String-Werte: ${empty.join(", ")}`);
}

test("i18n: de.json und en.json haben identische Key-Sets", () => {
  const de = readJson("de.json");
  const en = readJson("en.json");
  assertSameKeySets(de, en, "de.json", "en.json");
});

test("i18n: exercises.de.json und exercises.en.json haben identische Key-Sets", () => {
  const de = readJson("exercises.de.json");
  const en = readJson("exercises.en.json");
  assertSameKeySets(de, en, "exercises.de.json", "exercises.en.json");
});

test("i18n: keine der vier JSON-Dateien enthält einen leeren String-Wert", () => {
  for (const file of ["de.json", "en.json", "exercises.de.json", "exercises.en.json"]) {
    assertNoEmptyStringValues(readJson(file), file);
  }
});
