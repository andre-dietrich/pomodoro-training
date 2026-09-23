import { test } from "node:test";
import assert from "node:assert/strict";
import {
  getDayType,
  generateDayPlan,
  distributeBlocksAcrossWindow,
  getNextBlock,
  getTargetForExercise,
  getSetsPerBlock,
} from "./planGenerator.js";
import { EXERCISES } from "../data/exercises.js";

test("getDayType: Standardwoche Mo/Mi/Fr=A, Di/Do=B, Sa/So frei (§20)", () => {
  assert.equal(getDayType(new Date("2026-08-24T10:00:00")), "A"); // Montag
  assert.equal(getDayType(new Date("2026-08-25T10:00:00")), "B"); // Dienstag
  assert.equal(getDayType(new Date("2026-08-26T10:00:00")), "A"); // Mittwoch
  assert.equal(getDayType(new Date("2026-08-27T10:00:00")), "B"); // Donnerstag
  assert.equal(getDayType(new Date("2026-08-28T10:00:00")), "A"); // Freitag
  assert.equal(getDayType(new Date("2026-08-29T10:00:00")), null); // Samstag
  assert.equal(getDayType(new Date("2026-08-30T10:00:00")), null); // Sonntag
});

const FULL_EQUIPMENT = {
  dumbbells: { available: true },
  bench: { available: true },
  pullup_bar: { available: true },
};

test("generateDayPlan: Tag A mit voller Ausrüstung liefert die 6 Standardübungen in Reihenfolge (§21)", () => {
  const plan = generateDayPlan({ dayType: "A", equipment: FULL_EQUIPMENT });
  assert.deepEqual(
    plan.blocks.map((b) => b.exercise_id),
    [
      "dumbbell_bench_press",
      "pull_up",
      "bulgarian_split_squat",
      "dumbbell_row",
      "dumbbell_romanian_deadlift",
      "dumbbell_shoulder_press",
    ],
  );
});

test("generateDayPlan: Tag B mit voller Ausrüstung liefert die 6 Standardübungen in Reihenfolge (§22)", () => {
  const plan = generateDayPlan({ dayType: "B", equipment: FULL_EQUIPMENT });
  assert.deepEqual(
    plan.blocks.map((b) => b.exercise_id),
    ["push_up", "pull_up", "goblet_squat", "dumbbell_row", "single_leg_romanian_deadlift", "lateral_raise"],
  );
});

test("generateDayPlan: fehlende Bank ersetzt KH-Bankdrücken durch Liegestütz (gleiches Bewegungsmuster, §62)", () => {
  const equipment = { dumbbells: { available: true }, bench: { available: false }, pullup_bar: { available: true } };
  const plan = generateDayPlan({ dayType: "A", equipment });
  assert.equal(plan.blocks[0].exercise_id, "push_up");
  assert.equal(plan.blocks[0].substituted, true);
});

test("generateDayPlan: keine Klimmzugstange lässt den Block entfallen, wenn keine Alternative im gleichen Bewegungsmuster verfügbar ist", () => {
  const equipment = { dumbbells: { available: true }, bench: { available: true }, pullup_bar: { available: false } };
  const plan = generateDayPlan({ dayType: "A", equipment });
  assert.ok(!plan.blocks.some((b) => b.exercise_id === "pull_up"));
  assert.equal(plan.blocks.length, 5);
});

// Nutzer-Entscheidung 2026-08-28 (Übungsbibliothek-Redesign): manuelle Verfügbarkeits-Markierung
// wirkt im Tagesgenerator wie fehlende Ausrüstung (Substitution/Wegfall), kein README-Punkt.
test("generateDayPlan: manuell ausgeschlossene Übung wird trotz voller Ausrüstung ersetzt", () => {
  const plan = generateDayPlan({ dayType: "A", equipment: FULL_EQUIPMENT, excludedIds: ["dumbbell_bench_press"] });
  assert.equal(plan.blocks[0].exercise_id, "push_up");
  assert.equal(plan.blocks[0].substituted, true);
});

test("distributeBlocksAcrossWindow: verteilt Blöcke gleichmäßig über das Zeitfenster (§24)", () => {
  const blocks = [{ exercise_id: "a" }, { exercise_id: "b" }, { exercise_id: "c" }];
  const result = distributeBlocksAcrossWindow(blocks, { startTime: "08:00", endTime: "18:00" });
  assert.deepEqual(
    result.map((b) => b.scheduled_time),
    ["08:00", "13:00", "18:00"],
  );
});

test("distributeBlocksAcrossWindow: ein einzelner Block startet am Fensterbeginn", () => {
  const blocks = [{ exercise_id: "a" }];
  const result = distributeBlocksAcrossWindow(blocks, { startTime: "08:00", endTime: "18:00" });
  assert.equal(result[0].scheduled_time, "08:00");
});

test("getNextBlock: liefert den ersten noch nicht abgeschlossenen Block", () => {
  const blocks = [{ exercise_id: "a" }, { exercise_id: "b" }, { exercise_id: "c" }];
  assert.equal(getNextBlock(blocks, ["a"]).exercise_id, "b");
});

test("getNextBlock: liefert null, wenn alle Blöcke abgeschlossen sind", () => {
  const blocks = [{ exercise_id: "a" }, { exercise_id: "b" }];
  assert.equal(getNextBlock(blocks, ["a", "b"]), null);
});

test("getTargetForExercise: Tag A nutzt den Kraft-Wiederholungsbereich (§21)", () => {
  const bench = EXERCISES.find((e) => e.id === "dumbbell_bench_press");
  assert.deepEqual(getTargetForExercise(bench, "A"), { repRange: [5, 8], rirRange: [2, 3] });
});

test("getTargetForExercise: Tag B nutzt den Volumen-Wiederholungsbereich (§22)", () => {
  const bench = EXERCISES.find((e) => e.id === "dumbbell_bench_press");
  assert.deepEqual(getTargetForExercise(bench, "B"), { repRange: [8, 15], rirRange: [1, 3] });
});

test("getTargetForExercise: aktiver Deload überschreibt den RIR-Zielwert auf ~4, Wiederholungsbereich bleibt (§55)", () => {
  const bench = EXERCISES.find((e) => e.id === "dumbbell_bench_press");
  assert.deepEqual(getTargetForExercise(bench, "A", true), { repRange: [5, 8], rirRange: [4, 4] });
});

test("getSetsPerBlock: ohne Deload bleibt die Satzzahl unverändert", () => {
  assert.equal(getSetsPerBlock(2, false), 2);
});

test("getSetsPerBlock: aktiver Deload reduziert Arbeitssätze um 50% (§55)", () => {
  assert.equal(getSetsPerBlock(2, true), 1);
  assert.equal(getSetsPerBlock(4, true), 2);
});

test("getSetsPerBlock: Reduktion rundet nie auf 0 Sätze herunter", () => {
  assert.equal(getSetsPerBlock(1, true), 1);
});
