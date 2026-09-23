import { test } from "node:test";
import assert from "node:assert/strict";
import { getAvailableExercises } from "./exerciseFilter.js";

const EXERCISES = [
  { id: "dumbbell_bench_press", equipment_required: ["dumbbells", "bench"] },
  { id: "pull_up", equipment_required: ["pullup_bar"] },
  { id: "push_up", equipment_required: [] },
];

test("Übung ist verfügbar, wenn die gesamte benötigte Ausrüstung vorhanden ist (§7)", () => {
  const equipment = {
    dumbbells: { available: true },
    bench: { available: true },
    pullup_bar: { available: false },
  };
  const result = getAvailableExercises(EXERCISES, equipment).map((e) => e.id);
  assert.deepEqual(result, ["dumbbell_bench_press", "push_up"]);
});

test("Übung ohne Ausrüstungsanforderung ist immer verfügbar", () => {
  const equipment = { dumbbells: { available: false }, bench: { available: false }, pullup_bar: { available: false } };
  const result = getAvailableExercises(EXERCISES, equipment).map((e) => e.id);
  assert.deepEqual(result, ["push_up"]);
});

test("Übung mit fehlender Teilausrüstung (nur Kurzhanteln, keine Bank) ist nicht verfügbar", () => {
  const equipment = { dumbbells: { available: true }, bench: { available: false }, pullup_bar: { available: false } };
  const result = getAvailableExercises(EXERCISES, equipment).map((e) => e.id);
  assert.deepEqual(result, ["push_up"]);
});

// Review-Fund Task 10 (§103 Athletenmodell): Onboarding speichert das Profil, bevor Equipment
// erfasst ist - `equipment` kann also null sein, statt eines leeren Objekts. Muss ohne Exception
// einfach "keine Ausrüstung vorhanden" bedeuten (nur ausrüstungsfreie Übungen bleiben übrig).
test("equipment: null (Equipment noch nicht erfasst) wirft nicht, nur ausrüstungsfreie Übungen bleiben übrig", () => {
  const result = getAvailableExercises(EXERCISES, null).map((e) => e.id);
  assert.deepEqual(result, ["push_up"]);
});

// Nutzer-Entscheidung 2026-08-28 (Übungsbibliothek-Redesign): manuelle Verfügbarkeits-Markierung
// ergänzt die Equipment-Filterung, kein README-Punkt.
test("Manuell ausgeschlossene Übung ist trotz vorhandener Ausrüstung nicht verfügbar", () => {
  const equipment = {
    dumbbells: { available: true },
    bench: { available: true },
    pullup_bar: { available: true },
  };
  const result = getAvailableExercises(EXERCISES, equipment, ["push_up"]).map((e) => e.id);
  assert.deepEqual(result, ["dumbbell_bench_press", "pull_up"]);
});
