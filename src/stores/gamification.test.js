import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { setActivePinia, createPinia } from "pinia";
import { useGamificationStore } from "./gamification.js";
import { getAll } from "../db/index.js";

// Task 23: XP-Vergabe aus MoreView.loadGamification() in den Store verschoben - gleiche Wochen-Dedup
// (ein Event je `type:exercise_id` und Kalenderwoche). BENCHMARK_COMPLETED ist der einfachste
// deterministische Kandidat aus calculateXpEvents (ein Event je übergebenem Benchmark).
const BENCHMARKS = [{ date: "2026-09-01" }];

test("gamification-Store: awardPendingXp() zweimal in derselben Woche vergibt nur ein Event", async () => {
  setActivePinia(createPinia());
  const store = useGamificationStore();

  const first = await store.awardPendingXp({ now: new Date(2026, 8, 21, 10), setLogs: [], benchmarks: BENCHMARKS });
  const second = await store.awardPendingXp({ now: new Date(2026, 8, 24, 18), setLogs: [], benchmarks: BENCHMARKS });

  assert.equal(first.length, 1);
  assert.equal(first[0].type, "BENCHMARK_COMPLETED");
  assert.equal(second.length, 0);
  assert.equal(store.xpEvents.length, 1);
  assert.equal(store.totalXp, 200);
  assert.deepEqual(store.levelInfo, { level: 2, xpIntoLevel: 100, xpForNextLevel: 200 });

  const stored = await getAll("xpEvents");
  assert.equal(stored.length, 1);
});

test("gamification-Store: eine neue Woche vergibt ein weiteres Event, load() liest alle zurück", async () => {
  setActivePinia(createPinia());
  const store = useGamificationStore();

  // Sonntag 27.09. gehört noch zur Woche ab Mo 21.09. (ISO-Woche) - keine Vergabe.
  const sunday = await store.awardPendingXp({ now: new Date(2026, 8, 27, 20), setLogs: [], benchmarks: BENCHMARKS });
  assert.equal(sunday.length, 0);

  const nextWeek = await store.awardPendingXp({ now: new Date(2026, 8, 28, 9), setLogs: [], benchmarks: BENCHMARKS });
  assert.equal(nextWeek.length, 1);
  assert.equal(nextWeek[0].date, "2026-09-28");

  setActivePinia(createPinia());
  const reloaded = useGamificationStore();
  await reloaded.load();
  assert.equal(reloaded.xpEvents.length, 2);
  assert.equal(reloaded.totalXp, 400);
  assert.equal(reloaded.level, 3);
});
