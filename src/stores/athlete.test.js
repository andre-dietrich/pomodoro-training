import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { setActivePinia, createPinia } from "pinia";
import { useAthleteStore } from "./athlete.js";
import { useTrainingLogStore } from "./trainingLog.js";

// README §103 Athletenmodell: `stores/athlete.js` verdrahtet `buildAthleteProfile` mit den echten
// Stores. Der Getter darf nie werfen (auch ohne gespeichertes Profil), und er muss neu rechnen,
// sobald sich die zugrunde liegenden Trainingsdaten ändern (Pinia-Getter-Caching invalidiert über
// die reaktiven Store-Abhängigkeiten, nicht über einen manuellen "refresh").
test("Athlete-Store: ensure() lädt profile/equipment/trainingLog; profile-Getter liefert ein gültiges Modell und rechnet nach logSet neu (§103)", async () => {
  setActivePinia(createPinia());
  const athleteStore = useAthleteStore();

  await athleteStore.ensure();

  const initial = athleteStore.profile;
  assert.ok(initial);
  // Kein Profil gespeichert -> leeres, aber gültiges Modell (§103 "nichts wird geraten").
  assert.equal(initial.readiness.score, "UNKNOWN");
  assert.equal(initial.provenance.inputs.setLogCount, 0);
  const versionBefore = initial.provenance.version;

  const trainingLog = useTrainingLogStore();
  const sessionId = await trainingLog.startSession({
    exercise_id: "dumbbell_bench_press",
    day_type: "A",
    now: new Date("2026-09-23T10:00:00.000Z"),
  });
  await trainingLog.logSet(
    sessionId,
    {
      exercise_id: "dumbbell_bench_press",
      variation_id: "flat_bench",
      load_each_kg: 20,
      total_external_load_kg: 40,
      reps: 8,
      rir: 2,
      technique_score: "good",
      pain_score: "none",
    },
    new Date("2026-09-23T10:01:00.000Z"),
  );

  const after = athleteStore.profile;
  assert.equal(after.provenance.inputs.setLogCount, 1);
  assert.notEqual(after.provenance.version, versionBefore);
});
