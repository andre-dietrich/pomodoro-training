import { test } from "node:test";
import assert from "node:assert/strict";
import { applyScheduleOverrides, buildWeekEvents, getDailyAdherenceMap, planForDate } from "./calendar.js";

const EQUIPMENT = {
  dumbbells: { available: true },
  bench: { available: true },
  pullup_bar: { available: true },
};

test("applyScheduleOverrides: ersetzt die Uhrzeit eines Blocks, wenn eine Verschiebung vorliegt", () => {
  const blocks = [
    { exercise_id: "dumbbell_bench_press", scheduled_time: "08:00" },
    { exercise_id: "pull_up", scheduled_time: "10:00" },
  ];
  const overrides = [{ exercise_id: "pull_up", time: "14:30" }];
  const result = applyScheduleOverrides(blocks, overrides);
  assert.equal(result[0].scheduled_time, "08:00");
  assert.equal(result[1].scheduled_time, "14:30");
});

test("applyScheduleOverrides: lässt Blöcke ohne Verschiebung unverändert", () => {
  const blocks = [{ exercise_id: "dumbbell_bench_press", scheduled_time: "08:00" }];
  assert.equal(applyScheduleOverrides(blocks, [])[0].scheduled_time, "08:00");
});

test("planForDate: wendet nur die Overrides des Datums an und respektiert ausgeschlossene Übungen (§20)", () => {
  const wednesday = new Date("2026-09-23T00:00:00"); // Tag A
  const overrides = [
    { date: "2026-09-23", exercise_id: "pull_up", time: "17:30" },
    { date: "2026-09-24", exercise_id: "dumbbell_bench_press", time: "17:30" },
  ];
  const blocks = planForDate(wednesday, EQUIPMENT, overrides);
  assert.equal(blocks.find((b) => b.exercise_id === "pull_up").scheduled_time, "17:30");
  assert.notEqual(blocks.find((b) => b.exercise_id === "dumbbell_bench_press").scheduled_time, "17:30");

  const withExclusion = planForDate(wednesday, EQUIPMENT, [], ["dumbbell_shoulder_press"]);
  assert.ok(!withExclusion.some((b) => b.exercise_id === "dumbbell_shoulder_press"));
  assert.deepEqual(planForDate(new Date("2026-09-26T00:00:00"), EQUIPMENT, []), []); // Samstag frei
});

test("buildWeekEvents: erzeugt Events für Trainingstage, keine für freie Tage (§20)", () => {
  // Montag 2026-08-24 (A) bis Sonntag 2026-08-30 (frei)
  const weekStart = new Date("2026-08-24T00:00:00");
  const events = buildWeekEvents({ weekStart, equipment: EQUIPMENT, overrides: [], sessions: [] });

  const dates = new Set(events.map((e) => e.date));
  assert.ok(dates.has("2026-08-24")); // Montag A
  assert.ok(dates.has("2026-08-25")); // Dienstag B
  assert.ok(!dates.has("2026-08-29")); // Samstag frei
  assert.ok(!dates.has("2026-08-30")); // Sonntag frei

  const monday = events.filter((e) => e.date === "2026-08-24");
  assert.equal(monday.length, 6);
});

test("buildWeekEvents: markiert bereits abgeschlossene Blöcke", () => {
  const weekStart = new Date("2026-08-24T00:00:00");
  const sessions = [{ date: "2026-08-24", exercise_id: "dumbbell_bench_press", completed: true }];
  const events = buildWeekEvents({ weekStart, equipment: EQUIPMENT, overrides: [], sessions });
  const benchEvent = events.find((e) => e.date === "2026-08-24" && e.exercise_id === "dumbbell_bench_press");
  assert.equal(benchEvent.completed, true);
  const rowEvent = events.find((e) => e.date === "2026-08-24" && e.exercise_id === "dumbbell_row");
  assert.equal(rowEvent.completed, false);
});

test("buildWeekEvents: berücksichtigt eine Verschiebung für den richtigen Tag", () => {
  const weekStart = new Date("2026-08-24T00:00:00");
  const overrides = [{ date: "2026-08-25", exercise_id: "push_up", time: "16:00" }];
  const events = buildWeekEvents({ weekStart, equipment: EQUIPMENT, overrides, sessions: [] });
  const pushup = events.find((e) => e.date === "2026-08-25" && e.exercise_id === "push_up");
  assert.equal(pushup.time, "16:00");
});

test("getDailyAdherenceMap: liefert pro Tag das Verhältnis erledigt/geplant (§58)", () => {
  const sessions = [
    { date: "2026-08-24", exercise_id: "dumbbell_bench_press", completed: true },
    { date: "2026-08-24", exercise_id: "pull_up", completed: true },
  ];
  const map = getDailyAdherenceMap(sessions, EQUIPMENT, {
    fromDate: new Date("2026-08-24T00:00:00"),
    toDate: new Date("2026-08-25T00:00:00"),
  });
  const monday = map.find((d) => d.date === "2026-08-24");
  assert.ok(Math.abs(monday.ratio - 2 / 6) < 0.001);
  const tuesday = map.find((d) => d.date === "2026-08-25");
  assert.equal(tuesday.ratio, 0);
});

test("getDailyAdherenceMap: freie Tage haben ratio null (kein Trainingstag)", () => {
  const map = getDailyAdherenceMap([], EQUIPMENT, {
    fromDate: new Date("2026-08-29T00:00:00"),
    toDate: new Date("2026-08-29T00:00:00"),
  });
  assert.equal(map[0].ratio, null);
});
