import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { reactive } from "vue";
import { setActivePinia, createPinia } from "pinia";
import { useAssessmentDraftsStore } from "./assessmentDrafts.js";
import { get } from "../db/index.js";

test("assessmentDrafts: saveResult legt den Entwurf an und eine neue Store-Instanz lädt ihn wieder (§19 mehrtägig)", async () => {
  setActivePinia(createPinia());
  const drafts = useAssessmentDraftsStore();
  const now = new Date("2026-09-20T08:00:00Z");

  await drafts.saveResult("baseline", "pushup", { variant: "standard", repetitions: 12, technical_failure: true }, now);
  await drafts.saveResult("baseline", "dumbbell_row", { variation_id: "standard", load_each_kg: 20, reps: 8, rir: 2 });

  setActivePinia(createPinia());
  const reloaded = useAssessmentDraftsStore();
  const draft = await reloaded.load("baseline");

  assert.equal(draft.kind, "baseline");
  assert.equal(draft.startedAt, now.toISOString(), "startedAt bleibt beim ersten Ergebnis stehen");
  assert.deepEqual(Object.keys(draft.results).sort(), ["dumbbell_row", "pushup"]);
  assert.equal(draft.results.pushup.repetitions, 12);
  assert.equal(draft.results.dumbbell_row.load_each_kg, 20);
  // §19 mehrtägig: jede Kachel trägt ihren eigenen Abschlusszeitpunkt.
  assert.equal(draft.results.pushup.completedAt, now.toISOString());
  assert.ok(draft.results.dumbbell_row.completedAt);
});

test("assessmentDrafts: Entwürfe je kind getrennt, load() ohne Entwurf liefert null (§4.7)", async () => {
  setActivePinia(createPinia());
  const drafts = useAssessmentDraftsStore();
  await drafts.clear("benchmark");

  assert.equal(await drafts.load("benchmark"), null);
  await drafts.saveResult("benchmark", "pullup", { grip: "pronated", additional_load_kg: 0, repetitions: 6 });

  const benchmark = await get("assessmentDrafts", "benchmark");
  assert.deepEqual(Object.keys(benchmark.results), ["pullup"]);
  const baseline = await get("assessmentDrafts", "baseline");
  assert.ok(!baseline || !baseline.results.pullup, "Benchmark-Ergebnis landet nicht im Baseline-Entwurf");
});

test("assessmentDrafts: saveResult überschreibt eine wiederholte Kachel, clear() entfernt den Entwurf", async () => {
  setActivePinia(createPinia());
  const drafts = useAssessmentDraftsStore();
  await drafts.saveResult("benchmark", "pushup", { variant: "standard", repetitions: 10, technical_failure: true });
  await drafts.saveResult("benchmark", "pushup", { variant: "standard", repetitions: 14, technical_failure: true });

  assert.equal((await get("assessmentDrafts", "benchmark")).results.pushup.repetitions, 14);

  await drafts.clear("benchmark");
  assert.equal(await get("assessmentDrafts", "benchmark"), undefined);
  assert.equal(drafts.byKind.benchmark, null);
  assert.equal(await drafts.load("benchmark"), null);
});

test("assessmentDrafts: save() mit reaktivem Entwurf wirft keinen DataCloneError", async () => {
  setActivePinia(createPinia());
  const drafts = useAssessmentDraftsStore();
  const draft = reactive({ startedAt: "2026-09-23T08:00:00.000Z", results: { pushup: { repetitions: 3 } } });

  await drafts.save("baseline", draft);
  assert.equal((await get("assessmentDrafts", "baseline")).results.pushup.repetitions, 3);
});
