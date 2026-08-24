import { test } from "node:test";
import assert from "node:assert/strict";
import { EXERCISES } from "./exercises.js";
import exercisesDe from "../i18n/exercises.de.json" with { type: "json" };
import exercisesEn from "../i18n/exercises.en.json" with { type: "json" };

const KNOWN_EQUIPMENT_KEYS = [
  "dumbbells",
  "bench",
  "pullup_bar",
  "resistance_bands",
  "weighted_vest",
  "backpack_loading",
];

test("Übungsbibliothek: eindeutige IDs", () => {
  const ids = EXERCISES.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("Übungsbibliothek: equipment_required verwendet nur bekannte Ausrüstungs-Keys (§7)", () => {
  for (const exercise of EXERCISES) {
    for (const key of exercise.equipment_required) {
      assert.ok(
        KNOWN_EQUIPMENT_KEYS.includes(key),
        `${exercise.id} referenziert unbekannten Equipment-Key "${key}"`,
      );
    }
  }
});

test("Übungsbibliothek: jede Übung hat mindestens eine Variante mit mindestens einem Schritt", () => {
  for (const exercise of EXERCISES) {
    assert.ok(exercise.variations.length > 0, `${exercise.id} hat keine Variante`);
    for (const variation of exercise.variations) {
      assert.ok(variation.steps.length > 0, `${exercise.id}/${variation.id} hat keine Schritte`);
    }
  }
});

test("Übungsbibliothek: jeder Schritt hat einen übersetzten Text in DE und EN", () => {
  for (const exercise of EXERCISES) {
    for (const variation of exercise.variations) {
      for (const step of variation.steps) {
        assert.ok(exercisesDe[exercise.id]?.steps?.[step.order], `DE fehlt: ${step.instructionKey}`);
        assert.ok(exercisesEn[exercise.id]?.steps?.[step.order], `EN fehlt: ${step.instructionKey}`);
      }
    }
  }
});
