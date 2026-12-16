import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { setActivePinia, createPinia } from "pinia";
import { usePlanStore } from "./plan.js";
import { useProfileStore } from "./profile.js";
import { useEquipmentStore } from "./equipment.js";
import { useTrainingLogStore } from "./trainingLog.js";
import { useAthleteStore } from "./athlete.js";
import { toLocalDateString } from "../domain/date.js";

// Final-Review I2: Heute (NextUnitCard) und Training rufen denselben Resolver
// planStore.resolveSessionPlan - dieser Test fixiert, dass beide Aufrufe für dieselben Daten
// identische Einheiten liefern und dabei die §28/§31/§105-Regeln einhalten (Leiter-Variantenwechsel,
// variantenbezogene letzte Exposition, Basis-Bewertungsregeln statt angepasster Anzeige).

// Montag -> Tagestyp A (planGenerator DAY_TYPE_BY_WEEKDAY), Uhrzeit mittags.
const NOW = new Date(2026, 8, 21, 12, 0, 0);
const DAY_MS = 24 * 60 * 60 * 1000;

async function logExposure(trainingLog, { exerciseId, variationId, load = null, reps, rir, daysAgo }) {
  const at = new Date(NOW.getTime() - daysAgo * DAY_MS);
  const sessionId = await trainingLog.startSession({ exercise_id: exerciseId, day_type: "A", now: at });
  for (let i = 0; i < 2; i++) {
    await trainingLog.logSet(
      sessionId,
      {
        exercise_id: exerciseId,
        variation_id: variationId,
        load_each_kg: load,
        total_external_load_kg: load != null ? load * 2 : null,
        reps,
        rir,
        technique_score: "good",
        pain_score: "none",
      },
      new Date(at.getTime() + i * 60000),
    );
  }
  await trainingLog.completeSession(sessionId, at);
}

test("planStore.resolveSessionPlan: Heute und Training erhalten für dieselben Daten identische Einheiten (§28/§31/§105)", async () => {
  setActivePinia(createPinia());
  await useProfileStore().save({ age: 35, height_cm: 180, body_mass_kg: 80, training_experience: "returning", sex_for_reference_data: "male" });
  await useEquipmentStore().save({ dumbbells: { available: true, adjustable: true, minimum_kg_each: 2, maximum_kg_each: 30, increment_kg: 2 } });
  const trainingLog = useTrainingLogStore();
  await trainingLog.load();

  // Klimmzug (Leiter, kein Zusatzgewicht): zwei Expositionen am oberen Ende (Tag A: 4-8 Wdh, RIR 2)
  // in "base" -> READY_TO_PROGRESS -> nächste Sprosse (§31/§63).
  await logExposure(trainingLog, { exerciseId: "pull_up", variationId: "base", reps: 8, rir: 2, daysAgo: 4 });
  await logExposure(trainingLog, { exerciseId: "pull_up", variationId: "base", reps: 8, rir: 2, daysAgo: 2 });
  // KH-Bankdrücken: 5 @ RIR1 (Kapazität 6) reicht nicht für die Untergrenze 5 @ RIR2
  // -> LOAD_REDUCTION_RECOMMENDED (§30).
  await logExposure(trainingLog, { exerciseId: "dumbbell_bench_press", variationId: "flat_bench", load: 20, reps: 5, rir: 1, daysAgo: 2 });

  await useAthleteStore().ensure();
  const plan = usePlanStore();

  for (const exerciseId of ["pull_up", "dumbbell_bench_press"]) {
    const today = await plan.resolveSessionPlan(exerciseId, { now: NOW });
    const training = await plan.resolveSessionPlan(exerciseId, { now: NOW });
    assert.deepEqual(training, today, `${exerciseId}: Heute und Training müssen übereinstimmen`);
    assert.equal(today.dayType, "A");
    // §105 Punkt 4: Bewertungsregeln = Basisregeln des Tagestyps, unabhängig von der Anzeige.
    assert.deepEqual(today.evaluationRules, today.prescription.evaluationRules);
  }

  const pullUp = await plan.resolveSessionPlan("pull_up", { now: NOW });
  assert.equal(pullUp.variation.id, "progression_1");
  // §31: neue Sprosse = neue Messserie - keine letzte Leistung, Status TRAINING.
  assert.equal(pullUp.lastPerformance, null);
  assert.equal(pullUp.lastExposureStatus, "TRAINING");

  const bench = await plan.resolveSessionPlan("dumbbell_bench_press", { now: NOW });
  assert.equal(bench.loadStatus, "LOAD_REDUCTION_RECOMMENDED");
  assert.equal(bench.lastExposureStatus, "LOAD_REDUCTION_RECOMMENDED");
  assert.ok(bench.recommendedLoad < 20, `Lastempfehlung ${bench.recommendedLoad} muss unter 20 kg liegen`);
  assert.equal(bench.prescription.adaptations.blockedBy, "loadReduction");
});

// Final-Review Micro-Runde N1: Heute löst den Plan nach einem Check-in neu auf - dieser Test sichert
// ab, dass ein erneuter resolveSessionPlan()-Aufruf die neue Tagesform tatsächlich sieht.
test("planStore.resolveSessionPlan: nach einem Check-in mit Tagesform LOW liefert erneutes Auflösen die angepasste Vorgabe (§105)", async () => {
  setActivePinia(createPinia());
  await useProfileStore().save({ age: 35, height_cm: 180, body_mass_kg: 80, training_experience: "returning", sex_for_reference_data: "male" });
  await useEquipmentStore().save({ dumbbells: { available: true, adjustable: true, minimum_kg_each: 2, maximum_kg_each: 30, increment_kg: 2 } });
  const trainingLog = useTrainingLogStore();
  await trainingLog.load();
  await useAthleteStore().ensure();
  const plan = usePlanStore();
  // athleteStore.profile rechnet mit der echten Uhrzeit (Getter) - daher hier ebenfalls "jetzt".
  const now = new Date();

  const before = await plan.resolveSessionPlan("dumbbell_shoulder_press", { now });
  assert.equal(before.prescription.adaptations.readiness, null);

  await trainingLog.saveRecoveryLog({
    date: toLocalDateString(now),
    sleep_quality_1_to_5: 1,
    general_fatigue_1_to_5: 5,
    muscle_soreness_0_to_10: 2,
    joint_pain_0_to_10: 0,
    motivation_1_to_5: 2,
    paused_reason: null,
  });

  const after = await plan.resolveSessionPlan("dumbbell_shoulder_press", { now });
  assert.equal(after.prescription.adaptations.readiness, "LOW");
  // §105 Wirkung bei LOW: RIR-Band +1 (Cap 4), Sätze -1 (Floor 1), Pause +30 s (Cap 180 s).
  assert.deepEqual(
    after.prescription.display.rirRange,
    before.prescription.display.rirRange.map((r) => Math.min(4, r + 1)),
  );
  assert.equal(after.prescription.display.sets, Math.max(1, before.prescription.display.sets - 1));
  assert.ok(after.prescription.display.restSeconds > before.prescription.display.restSeconds);
  // §105 Punkt 4: Bewertungsregeln bleiben die Basisregeln.
  assert.deepEqual(after.evaluationRules, before.evaluationRules);
});
