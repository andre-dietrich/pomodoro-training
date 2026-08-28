import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { reactive } from "vue";
import { put, get } from "./index.js";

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
