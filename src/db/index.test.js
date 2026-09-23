import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { reactive } from "vue";
import { put, get, getAllByIndex } from "./index.js";

test("put() speichert ein reaktives Vue-Objekt mit verschachtelten Objekten fehlerfrei (kein DataCloneError)", async () => {
  const form = reactive({
    id: "equipment",
    dumbbells: { available: true, adjustable: true, minimum_kg_each: 2 },
  });

  await put("equipment", form);
  const stored = await get("equipment", "equipment");

  assert.deepEqual(stored, { id: "equipment", dumbbells: { available: true, adjustable: true, minimum_kg_each: 2 } });
});

test("put() funktioniert auch, wenn eine reaktive verschachtelte Eigenschaft erst über mehrere Spreads weitergereicht wurde", async () => {
  // Reproduziert den echten Bug: EquipmentStep spreadet `form` (reactive) einmal in ein
  // plaues Objekt, der Store spreadet das nochmal -> form.dumbbells bleibt dabei ein
  // reaktiver Proxy, weil ein flaches toRaw() das nicht erfasst.
  const form = reactive({ dumbbells: { available: true } });
  const onceSpread = { ...form };
  const twiceSpread = { ...onceSpread, id: "equipment" };

  await put("equipment", twiceSpread);
  const stored = await get("equipment", "equipment");

  assert.deepEqual(stored, { id: "equipment", dumbbells: { available: true } });
});

// Mockup-Brief 2026-08-28, "Batch 3: Umsetzungsplan" Punkt 3: neuer xpEvents-Store (DB_VERSION 3).
test("xpEvents-Store (DB_VERSION 3) ist nach dem Schema-Upgrade nutzbar", async () => {
  const record = { id: "xp1", date: "2026-08-24", type: "ADHERENCE", xp: 40 };

  await put("xpEvents", record);
  const stored = await get("xpEvents", "xp1");

  assert.deepEqual(stored, record);
});

test("v5-Stores profileHistory/goals/assessmentDrafts sind nach dem Upgrade nutzbar (§103/§106)", async () => {
  const historyRecord = {
    id: "hist1",
    changed_at: "2026-09-23T10:00:00.000Z",
    changes: { body_mass_kg: { from: 80, to: 81 } },
  };
  await put("profileHistory", historyRecord);
  assert.deepEqual(await get("profileHistory", "hist1"), historyRecord);

  const goalRecord = { id: "goal1", type: "body_mass", target: 78 };
  await put("goals", goalRecord);
  assert.deepEqual(await get("goals", "goal1"), goalRecord);
  assert.deepEqual(await getAllByIndex("goals", "by_type", "body_mass"), [goalRecord]);

  const draftRecord = { kind: "benchmark", startedAt: "2026-09-23T10:00:00.000Z", results: {} };
  await put("assessmentDrafts", draftRecord);
  assert.deepEqual(await get("assessmentDrafts", "benchmark"), draftRecord);
});
