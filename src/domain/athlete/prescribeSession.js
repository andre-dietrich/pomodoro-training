// README §103 (Pausen-Mapping/Rampen-Annahmen) + §105 (Tagesform-Anpassung, Vorrangreihenfolge).
// `prescribeSession` ist die einzige Stelle, an der Rampe (§23) und Tagesform (§105) auf eine
// reguläre Plan-Vorgabe (planGenerator.getTargetForExercise/getSetsPerBlock) angewendet werden -
// Today/TrainingView rufen ausschließlich das hier auf, statt Rampe/Tagesform selbst zu verdrahten.
//
// §105 Vorrangreihenfolge (bindend, siehe Task-12-Brief "Controller-Regel"):
//   1. letzte Exposition PAUSED_PAIN ODER aktuelle Lastempfehlung LOAD_REDUCTION_RECOMMENDED
//      -> keine Rampen-/Tagesform-Anpassung, nur `adaptations.blockedBy` gesetzt.
//   2. Deload aktiv (§55) -> nur die (bereits in `base`/`getSetsPerBlock` enthaltenen) Deload-Regeln,
//      Rampe und Tagesform werden NICHT zusätzlich angewendet.
//   3. sonst: Rampe (§23), danach ggf. Tagesform LOW obendrauf (die Caps in applyReadiness machen
//      dieses Stapeln sicher).
// §105 Punkt 4: `evaluationRules` sind IMMER die Basisregeln aus `getTargetForExercise` - Rampe und
// Tagesform verändern ausschließlich die Anzeige-Vorgabe (`display`), nie die Bewertung.
import { getTargetForExercise, getSetsPerBlock, BASE_SETS_PER_BLOCK } from "../planGenerator.js";
import { getRestSeconds } from "../timer.js";
import { applyRampIn } from "./rampIn.js";
import { applyReadiness } from "./readiness.js";

export function prescribeSession({
  athlete,
  exercise,
  dayType,
  deloadActive,
  baseSets = BASE_SETS_PER_BLOCK,
  loadStatus = null,
  lastExposureStatus = null,
}) {
  const base = getTargetForExercise(exercise, dayType, deloadActive);
  // Immer aus `base`, nie aus der (evtl. rampen-/tagesform-angepassten) Anzeige-Vorgabe (§105 Punkt 4).
  const evaluationRules = {
    lowerReps: base.repRange[0],
    upperReps: base.repRange[1],
    targetRir: base.rirRange[0],
  };

  const strengthLevel =
    athlete?.strength?.byPattern?.[exercise.movement_pattern]?.level ?? athlete?.strength?.overallLevel ?? null;

  let display = {
    repRange: base.repRange,
    rirRange: base.rirRange,
    sets: getSetsPerBlock(baseSets, deloadActive),
    // Bindend: KEIN `readiness` hier - die Tagesform-Pausenerhöhung kommt weiter unten ausschließlich
    // über `applyReadiness`, sonst würde LOW doppelt gezählt (siehe Modul-Kommentar in timer.js).
    restSeconds: getRestSeconds(exercise.movement_pattern, { strengthLevel }),
  };

  const reasons = [];
  const adaptations = { rampIn: null, readiness: null, deload: false, blockedBy: null };

  if (athlete == null) {
    return { display, evaluationRules, reasons, adaptations };
  }

  // §105 Vorrang 1: Schmerz-/Lastreduktions-Banner (§30/§56) übernehmen unverändert - keine Adaption.
  if (lastExposureStatus === "PAUSED_PAIN" || loadStatus === "LOAD_REDUCTION_RECOMMENDED") {
    adaptations.blockedBy = lastExposureStatus === "PAUSED_PAIN" ? "pain" : "loadReduction";
    reasons.push(
      adaptations.blockedBy === "pain" ? "prescription.reason.blockedByPain" : "prescription.reason.blockedByLoadReduction",
    );
    return { display, evaluationRules, reasons, adaptations };
  }

  // §105 Vorrang 2: Deload schlägt Rampe/Tagesform (§98 Test 9) - `base`/`display.sets` tragen die
  // Deload-Regeln (§55) bereits, hier wird nur noch die Adaption markiert.
  if (deloadActive) {
    adaptations.deload = true;
    reasons.push("prescription.reason.deload");
    return { display, evaluationRules, reasons, adaptations };
  }

  // §105 Vorrang 3a: Anfänger-Rampe (§23). `athlete.trainingStatus.rampIn` ist bereits die fertige
  // Ableitung aus buildAthleteProfile (getRampInPhase) - hier nur noch anwenden.
  const rampIn = athlete?.trainingStatus?.rampIn ?? { active: false, week: null };
  if (rampIn.active) {
    const applied = applyRampIn(base, display.sets, rampIn);
    display = { ...display, sets: applied.sets, rirRange: applied.rirRange };
    adaptations.rampIn = rampIn.week;
    reasons.push(`prescription.reason.rampInWeek${rampIn.week}`);
  }

  // §105 Vorrang 3b: Tagesform LOW obendrauf - die Caps (RIR-Cap 4, Pause-Cap 180s) in applyReadiness
  // machen dieses Stapeln mit einer evtl. bereits aktiven Rampe sicher.
  const readiness = athlete?.readiness ?? { score: "UNKNOWN", reasons: [] };
  if (readiness.score === "LOW") {
    const readinessResult = applyReadiness({ ...display, reasons: [] }, readiness);
    display = {
      repRange: display.repRange,
      rirRange: readinessResult.rirRange,
      sets: readinessResult.sets,
      // Fix round 1: `applyReadiness` doesn't know the movement pattern, so its +30s would also
      // apply to Accessory-Übungen (§103: "unabhängig von Kraftlevel und Tagesform IMMER 90s") -
      // recompute via `getRestSeconds` (which already exempts accessory before ever adding the
      // readiness bump) instead of taking `readinessResult.restSeconds` at face value.
      restSeconds: getRestSeconds(exercise.movement_pattern, { strengthLevel, readiness: readiness.score }),
    };
    adaptations.readiness = "LOW";
    reasons.push("prescription.reason.readinessLow", ...readinessResult.reasons);
  }

  return { display, evaluationRules, reasons, adaptations };
}
