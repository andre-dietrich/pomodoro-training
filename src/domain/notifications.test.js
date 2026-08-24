import { test } from "node:test";
import assert from "node:assert/strict";
import { getDueBlock } from "./notifications.js";

const BLOCKS = [
  { exercise_id: "dumbbell_bench_press", scheduled_time: "08:00" },
  { exercise_id: "pull_up", scheduled_time: "10:00" },
];

test("getDueBlock: findet einen Block, dessen Zeit erreicht ist und noch nicht benachrichtigt wurde", () => {
  const now = new Date(2026, 7, 24, 10, 2); // 10:02, Block ist um 10:00 fällig
  assert.equal(getDueBlock(BLOCKS, now, [])?.exercise_id, "pull_up");
});

test("getDueBlock: ignoriert Blöcke, die noch in der Zukunft liegen", () => {
  const now = new Date(2026, 7, 24, 8, 2); // 8:02 -> Bankdrücken (8:00) fällig, Klimmzug (10:00) noch nicht
  assert.equal(getDueBlock(BLOCKS, now, [])?.exercise_id, "dumbbell_bench_press");
});

test("getDueBlock: liefert null, wenn kein Block fällig ist", () => {
  const now = new Date(2026, 7, 24, 6, 0); // vor allen Blöcken
  assert.equal(getDueBlock(BLOCKS, now, []), null);
});

test("getDueBlock: überspringt bereits benachrichtigte Blöcke", () => {
  const now = new Date(2026, 7, 24, 10, 2);
  assert.equal(getDueBlock(BLOCKS, now, ["dumbbell_bench_press", "pull_up"]), null);
});

test("getDueBlock: ein Block gilt nur kurz nach Fälligkeit als 'due' (kein Nachtrommeln nach 5 Minuten)", () => {
  const now = new Date(2026, 7, 24, 10, 10); // 10 Minuten nach Fälligkeit
  assert.equal(getDueBlock(BLOCKS, now, ["dumbbell_bench_press"]), null);
});
