import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { setActivePinia, createPinia } from "pinia";
import { useScheduleStore } from "./schedule.js";
import { get } from "../db/index.js";

// Reiner CRUD-Roundtrip (Anwendung der Overrides auf einen Tagesplan ist in domain/calendar.test.js
// abgedeckt) - analog zum Store-Test-Pattern in goals.test.js.

test("schedule-Store: setOverride() persistiert im CalendarView-kompatiblen Format", async () => {
  setActivePinia(createPinia());
  const schedule = useScheduleStore();

  const record = await schedule.setOverride("2026-09-23", "pull_up", "10:30");

  assert.deepEqual(record, { id: "2026-09-23_pull_up", date: "2026-09-23", exercise_id: "pull_up", time: "10:30" });
  assert.deepEqual(await get("scheduleOverrides", "2026-09-23_pull_up"), record);
  assert.deepEqual(schedule.forDate("2026-09-23"), [record]);
});

test("schedule-Store: erneutes setOverride() für denselben Block ersetzt statt zu duplizieren", async () => {
  setActivePinia(createPinia());
  const schedule = useScheduleStore();

  await schedule.setOverride("2026-09-24", "push_up", "09:00");
  await schedule.setOverride("2026-09-24", "push_up", "14:30");

  assert.equal(schedule.forDate("2026-09-24").length, 1);
  assert.equal(schedule.forDate("2026-09-24")[0].time, "14:30");
});

test("schedule-Store: load() liest gespeicherte Overrides, forDate() filtert nach Datum", async () => {
  setActivePinia(createPinia());
  await useScheduleStore().setOverride("2026-09-25", "goblet_squat", "16:00");

  setActivePinia(createPinia());
  const fresh = useScheduleStore();
  assert.deepEqual(fresh.overrides, []);
  await fresh.load();

  assert.ok(fresh.overrides.some((o) => o.id === "2026-09-25_goblet_squat"));
  assert.deepEqual(
    fresh.forDate("2026-09-25").map((o) => o.time),
    ["16:00"],
  );
  assert.deepEqual(fresh.forDate("2026-01-01"), []);
});
