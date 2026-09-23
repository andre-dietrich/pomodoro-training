// README §106 (Zielmodell), §107 (12-Wochen-Prognose/Priors), §70 (Körpergewicht: 7-Tage-Mittel),
// §5 (Sicherheitsgrenzen), §98 Tests 13/14/15/17. Pure, framework-free: no Vue/Pinia imports
// (CLAUDE.md). Baut auf `forecast.js` (Task 14/15) und `athlete/strengthLevel.js` (Task 6) auf.

import { effectiveRate, projectSeries, weeksUntil, priorsForLevel, PRIORS, SCENARIO_HORIZON_WEEKS } from "./forecast.js";
import { nextLevelThreshold } from "./athlete/strengthLevel.js";
import { bmi } from "./metrics.js";
import { toLocalDateString } from "./date.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

export const GOAL_TYPES = ["body_mass", "exercise_e1rm", "exercise_reps", "relative_strength"];
export const GOAL_STATUS = ["ACHIEVED", "AHEAD", "ON_TRACK", "BEHIND", "UNKNOWN"];

function toMs(value) {
  return value instanceof Date ? value.getTime() : value;
}

// "YYYY-MM-DD" -> Ortszeit-Mitternacht dieses Datums (ms). Siehe forecast.js localMidnight - hier
// dupliziert, weil forecast.js sie nicht exportiert (Modul-Grenze bewusst schmal gehalten).
function localMidnight(dateStr) {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day).getTime();
}

function addWeeksIso(now, weeks) {
  return toLocalDateString(new Date(toMs(now) + weeks * WEEK_MS));
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

// README §106: "Ziel unter start" -> Richtung "down" (z. B. Körpergewicht abnehmen), sonst "up".
function goalDirection(goal) {
  return goal.target_value < goal.start_value ? "down" : "up";
}

function computeProgressPercent(goal, current) {
  if (current == null) return 0;
  if (goal.target_value === goal.start_value) return 100;
  const ratio = (current - goal.start_value) / (goal.target_value - goal.start_value);
  return clamp(ratio, 0, 1) * 100;
}

// §107: Obergrenze der Wochenrate für den jeweiligen Zieltyp - dieselben Priors/Formeln wie
// forecast.js effectiveRate/maxRateFor, hier aber ohne Regressionsfit (Plausibilität/Vorschläge
// sind rein formelbasiert, siehe checkGoalPlausibility/suggestGoals unten).
function maxRateForGoalType({ type, direction, current, priors }) {
  if (type === "body_mass") {
    return direction === "down" ? Math.min(priors.maxLossKg, (priors.maxLossPct / 100) * current) : priors.maxGainKg;
  }
  if (type === "exercise_e1rm" || type === "relative_strength") {
    return (priors.maxE1rmRatePct / 100) * current;
  }
  if (type === "exercise_reps") {
    return priors.maxRepsRate;
  }
  throw new Error(`Unbekannter Zieltyp: ${type}`);
}

// §107 Sättigungsmodell rückwärts aufgelöst: h = -ln(1 - Δλ/maxRate)/λ, null wenn Δλ/maxRate >= 1
// (jenseits der Asymptote nie erreichbar - IMPLAUSIBLE unabhängig vom Zieldatum, §106).
function computeEarliestWeeks({ delta, halfLifeWeeks, maxRate }) {
  if (!(maxRate > 0)) return null;
  const lambda = Math.LN2 / halfLifeWeeks;
  const ratio = (Math.abs(delta) * lambda) / maxRate;
  if (ratio >= 1) return null;
  return -Math.log(1 - ratio) / lambda;
}

// README §106 Bewertungstabelle. `forecast` ist das Ergebnis von forecastExercise/forecastBodyMass
// (Task 14/15) - `forecast.status === "OK"` und `forecast.fit` werden wiederverwendet, keine eigene
// Regression. `currentVariationRank`/`goalVariationRank` (difficulty_rank, §63) werden vom Aufrufer
// aus der Übungsdefinition aufgelöst (goals.js kennt src/data/exercises.js bewusst nicht).
export function evaluateGoal({ goal, current, forecast, priors, now, currentVariationRank = null, goalVariationRank = null }) {
  const direction = goalDirection(goal);
  const weeksRemaining = goal.target_date != null ? (localMidnight(goal.target_date) - toMs(now)) / WEEK_MS : null;
  const requiredRatePerWeek =
    weeksRemaining != null && current != null ? (goal.target_value - current) / weeksRemaining : null;

  const base = {
    goalId: goal.id,
    currentValue: current ?? null,
    targetValue: goal.target_value,
    direction,
    requiredRatePerWeek,
    weeksRemaining,
  };

  // ACHIEVED: direktionsbewusst, Körpergewicht ausschließlich über den (vom Aufrufer als `current`
  // übergebenen) 7-Tage-Mittelwert (§70/§98 Test 17).
  const reached = current != null && (direction === "down" ? current <= goal.target_value : current >= goal.target_value);
  if (reached) {
    return {
      ...base,
      status: "ACHIEVED",
      progressPercent: 100,
      currentRatePerWeek: null,
      projectedDate: null,
      projectedDateRange: null,
    };
  }

  // exercise_reps: aktuelle Variante unterhalb der Zielvariante -> Rang-Fortschritt statt Prognose (§63/§106).
  if (goal.type === "exercise_reps" && currentVariationRank != null && goalVariationRank != null && currentVariationRank < goalVariationRank) {
    return {
      ...base,
      status: "UNKNOWN",
      reason: "VARIATION_NOT_REACHED",
      progressPercent: (currentVariationRank / goalVariationRank) * 100,
      currentRatePerWeek: null,
      projectedDate: null,
      projectedDateRange: null,
    };
  }

  if (forecast?.status !== "OK" || current == null) {
    return {
      ...base,
      status: "UNKNOWN",
      reason: "NOT_ENOUGH_DATA",
      progressPercent: computeProgressPercent(goal, current),
      currentRatePerWeek: null,
      projectedDate: null,
      projectedDateRange: null,
    };
  }

  const kind = goal.type === "body_mass" ? "bodyMass" : goal.type === "exercise_reps" ? "reps" : "e1rm";
  const { bEff } = effectiveRate({ fit: forecast.fit, priors, kind });
  const series26 = projectSeries({ fit: forecast.fit, horizonWeeks: SCENARIO_HORIZON_WEEKS, priors, kind, now });
  const weeks = weeksUntil(series26, goal.target_value, direction);

  const projectedDate = weeks.center != null ? addWeeksIso(now, weeks.center) : null;
  const projectedDateRange = {
    earliest: weeks.earliest != null ? addWeeksIso(now, weeks.earliest) : null,
    latest: weeks.latest != null ? addWeeksIso(now, weeks.latest) : null,
  };

  const wrongDirection = (direction === "up" && bEff <= 0) || (direction === "down" && bEff >= 0);

  let status;
  let reason;
  if (goal.target_date != null) {
    const targetMs = localMidnight(goal.target_date);
    const projectedMs = projectedDate != null ? localMidnight(projectedDate) : null;
    if (projectedMs != null && projectedMs <= targetMs - 14 * DAY_MS) {
      status = "AHEAD";
    } else if (projectedMs != null && projectedMs <= targetMs) {
      status = "ON_TRACK";
    } else {
      status = "BEHIND";
      reason = wrongDirection ? "WRONG_DIRECTION" : "BEYOND_HORIZON";
    }
  } else if (projectedDate != null) {
    status = "ON_TRACK";
  } else {
    status = "BEHIND";
    reason = wrongDirection ? "WRONG_DIRECTION" : "BEYOND_HORIZON";
  }

  return {
    ...base,
    status,
    ...(reason ? { reason } : {}),
    progressPercent: computeProgressPercent(goal, current),
    currentRatePerWeek: bEff,
    projectedDate,
    projectedDateRange,
  };
}

// README §106 Plausibilität + §5 Sicherheitsgrenzen. Rein formelbasiert (kein Regressionsfit nötig) -
// `priors` ist priorsForLevel(level) bzw. PRIORS.bodyMass, `current` der aktuelle Wert der Kennzahl.
export function checkGoalPlausibility({ goal, current, priors, heightCm = null, now }) {
  const direction = goalDirection(goal);
  const delta = goal.target_value - current;
  const maxRate = maxRateForGoalType({ type: goal.type, direction, current, priors });

  const weeksRemaining = goal.target_date != null ? (localMidnight(goal.target_date) - toMs(now)) / WEEK_MS : null;
  const requiredRatePerWeek = weeksRemaining != null ? delta / weeksRemaining : null;

  const earliestWeeks = computeEarliestWeeks({ delta, halfLifeWeeks: priors.halfLifeWeeks, maxRate });
  const earliestPlausibleDate = earliestWeeks != null ? addWeeksIso(now, earliestWeeks) : null;

  // UNSAFE (§5) - zuerst geprüft, unabhängig vom Zieldatum.
  if (goal.type === "body_mass") {
    if (heightCm != null && bmi(goal.target_value, heightCm) < 18.5) {
      return { level: "UNSAFE", requiredRatePerWeek, maxPlausibleRatePerWeek: maxRate, earliestPlausibleDate };
    }
    if (direction === "down" && requiredRatePerWeek != null && Math.abs(requiredRatePerWeek) > 0.01 * current) {
      return { level: "UNSAFE", requiredRatePerWeek, maxPlausibleRatePerWeek: maxRate, earliestPlausibleDate };
    }
  }

  let level;
  if (goal.target_date != null) {
    const ratio = requiredRatePerWeek != null && maxRate > 0 ? Math.abs(requiredRatePerWeek) / maxRate : Infinity;
    level = ratio > 1 ? "IMPLAUSIBLE" : ratio > 0.7 ? "AMBITIOUS" : "OK";
  } else {
    level = earliestPlausibleDate == null ? "IMPLAUSIBLE" : "OK";
  }

  return { level, requiredRatePerWeek, maxPlausibleRatePerWeek: maxRate, earliestPlausibleDate };
}

// README §106: "wird automatisch als erreicht markiert, sobald ein gültiger Wert das Zielkriterium
// erfüllt". `currentValues[goal.id]` ist bereits die richtige Kennzahl (7-Tage-Mittel bei
// body_mass, §98 Test 17 - eine Einzelwiegung unterhalb des Ziels darf hier NICHT ankommen).
export function detectAchievedGoals({ goals, currentValues, now }) {
  const achievedAt = new Date(toMs(now)).toISOString();
  const results = [];

  for (const goal of goals) {
    if (goal.achieved_at != null || goal.archived_at != null) continue;
    const current = currentValues[goal.id];
    if (current == null) continue;

    const direction = goalDirection(goal);
    const reached = direction === "down" ? current <= goal.target_value : current >= goal.target_value;
    if (reached) results.push({ goalId: goal.id, achieved_at: achievedAt });
  }

  return results;
}

function hasOpenGoal(existingGoals, type, exerciseId = null) {
  return existingGoals.some((g) => g.type === type && (g.exercise_id ?? null) === exerciseId && g.achieved_at == null && g.archived_at == null);
}

// README §106 "Vorschläge": bis zu `max` Ziele, feste Reihenfolge, keine Duplikate (offenes Ziel
// desselben Typs+Übung wird übersprungen). Reine Vorschläge - `checkGoalPlausibility` wird bewusst
// NICHT hier aufgerufen (der Store/UI entscheidet, ob/wann ein Vorschlag tatsächlich angelegt wird);
// `suggested_target_date` ist trotzdem grob plausibel geschätzt, damit die UI kein leeres Datum zeigt.
export function suggestGoals({ athlete, exercises, existingGoals, now, max = 3 }) {
  const suggestions = [];

  function push(candidate) {
    if (suggestions.length >= max) return;
    if (hasOpenGoal(existingGoals, candidate.type, candidate.exercise_id ?? null)) return;
    suggestions.push(candidate);
  }

  // (1) nächste Kraftstufe je Bewegungsmuster, für die jeweils beste Lastübung (§103 byPattern.sourceExerciseId).
  for (const pattern of Object.keys(athlete.strength.byPattern)) {
    if (suggestions.length >= max) break;

    const patternStrength = athlete.strength.byPattern[pattern];
    if (!patternStrength?.level || !patternStrength.sourceExerciseId || athlete.body.massKg == null) continue;

    const threshold = nextLevelThreshold({
      pattern,
      level: patternStrength.level,
      sex: athlete.static.sex,
      age: athlete.static.age,
    });
    if (!threshold) continue;

    const exerciseId = patternStrength.sourceExerciseId;
    const current = athlete.strength.byExercise[exerciseId]?.e1rmTotalKg;
    if (current == null) continue;

    const targetValue = threshold.relativeStrength * athlete.body.massKg;
    const priors = priorsForLevel(patternStrength.level);
    const earliestWeeks = computeEarliestWeeks({
      delta: targetValue - current,
      halfLifeWeeks: priors.halfLifeWeeks,
      maxRate: (priors.maxE1rmRatePct / 100) * current,
    });
    const weeks = (earliestWeeks ?? SCENARIO_HORIZON_WEEKS) * 1.25;

    push({
      type: "exercise_e1rm",
      exercise_id: exerciseId,
      variation_id: null,
      target_value: targetValue,
      suggested_target_date: addWeeksIso(now, weeks),
      rationaleKey: "goals.suggest.nextLevel",
    });
  }

  // (2) 1,0x Körpergewicht beim KH-Bankdrücken, sobald in Reichweite (0,6 <= aktuell < 1,0).
  if (suggestions.length < max) {
    const benchPress = athlete.strength.byExercise?.dumbbell_bench_press;
    if (benchPress?.relativeStrength != null && benchPress.relativeStrength >= 0.6 && benchPress.relativeStrength < 1.0) {
      const priors = priorsForLevel(benchPress.level);
      const current = benchPress.relativeStrength;
      const earliestWeeks = computeEarliestWeeks({
        delta: 1.0 - current,
        halfLifeWeeks: priors.halfLifeWeeks,
        maxRate: (priors.maxE1rmRatePct / 100) * current,
      });
      push({
        type: "relative_strength",
        exercise_id: "dumbbell_bench_press",
        variation_id: null,
        target_value: 1.0,
        suggested_target_date: addWeeksIso(now, earliestWeeks ?? SCENARIO_HORIZON_WEEKS),
        rationaleKey: "goals.suggest.bodyweightBench",
      });
    }
  }

  // (3) 10 Klimmzüge (pronated) / 20 Liegestütze (standard) - nur wenn die aktuelle Variante bereits
  // die Zielvariante ist (sonst greift §63 Variantenwechsel zuerst, nicht ein Reps-Ziel).
  if (suggestions.length < max) {
    const pullUp = athlete.strength.byExercise?.pull_up;
    if (pullUp?.currentVariationId === "pronated" && pullUp.maxReps28d != null && pullUp.maxReps28d < 10) {
      const priors = priorsForLevel(pullUp.level);
      const earliestWeeks = computeEarliestWeeks({
        delta: 10 - pullUp.maxReps28d,
        halfLifeWeeks: priors.halfLifeWeeks,
        maxRate: priors.maxRepsRate,
      });
      push({
        type: "exercise_reps",
        exercise_id: "pull_up",
        variation_id: "pronated",
        target_value: 10,
        suggested_target_date: addWeeksIso(now, earliestWeeks ?? SCENARIO_HORIZON_WEEKS),
        rationaleKey: "goals.suggest.tenPullups",
      });
    }
  }

  if (suggestions.length < max) {
    const pushUp = athlete.strength.byExercise?.push_up;
    if (pushUp?.currentVariationId === "standard" && pushUp.maxReps28d != null && pushUp.maxReps28d < 20) {
      const priors = priorsForLevel(pushUp.level);
      const earliestWeeks = computeEarliestWeeks({
        delta: 20 - pushUp.maxReps28d,
        halfLifeWeeks: priors.halfLifeWeeks,
        maxRate: priors.maxRepsRate,
      });
      push({
        type: "exercise_reps",
        exercise_id: "push_up",
        variation_id: "standard",
        target_value: 20,
        suggested_target_date: addWeeksIso(now, earliestWeeks ?? SCENARIO_HORIZON_WEEKS),
        rationaleKey: "goals.suggest.twentyPushups",
      });
    }
  }

  // (4) Körpergewicht bis BMI < 25, konservatives Tempo 0,5 %/Woche (nicht die Obergrenze aus §107).
  if (suggestions.length < max) {
    const heightCm = athlete.static.heightCm;
    const massKg = athlete.body.massKg;
    if (heightCm != null && massKg != null) {
      const currentBmi = bmi(massKg, heightCm);
      if (currentBmi > 25) {
        const targetMass = 25 * (heightCm / 100) ** 2;
        const earliestWeeks = computeEarliestWeeks({
          delta: targetMass - massKg,
          halfLifeWeeks: PRIORS.bodyMass.halfLifeWeeks,
          maxRate: 0.005 * massKg,
        });
        push({
          type: "body_mass",
          exercise_id: null,
          variation_id: null,
          target_value: targetMass,
          suggested_target_date: addWeeksIso(now, earliestWeeks ?? SCENARIO_HORIZON_WEEKS),
          rationaleKey: "goals.suggest.bmi25",
        });
      }
    }
  }

  return suggestions.slice(0, max);
}
