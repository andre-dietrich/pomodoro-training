import { test } from "node:test";
import assert from "node:assert/strict";
import { applyScheduleOverrides, extraDayTypeFor, getDailyAdherenceMap, planForDate, resolveDayType } from "./calendar.js";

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

test("resolveDayType/extraDayTypeFor: Ruhetag wird per Override Trainingstag, A/B wechseln weiter ab (§20)", () => {
  const saturday = new Date("2026-09-26T00:00:00");
  const sunday = new Date("2026-09-27T00:00:00");
  assert.equal(resolveDayType(saturday, []), null);
  assert.equal(extraDayTypeFor(saturday, []), "B"); // Freitag war A

  const overrides = [{ id: "2026-09-26_day_type", date: "2026-09-26", day_type: "B" }];
  assert.equal(resolveDayType(saturday, overrides), "B");
  assert.equal(extraDayTypeFor(sunday, overrides), "A");
  assert.ok(planForDate(saturday, EQUIPMENT, overrides).length > 0);
});
