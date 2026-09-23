// README §106 (Zielmodell), §107 (12-Wochen-Prognose/Priors), §70 (Körpergewicht: 7-Tage-Mittel),
// §5 (Sicherheitsgrenzen), §98 Tests 13/14/15/17. Pure, framework-free: no Vue/Pinia imports
// (CLAUDE.md). Baut auf `forecast.js` (Task 14/15) und `athlete/strengthLevel.js` (Task 6) auf.

import { effectiveRate, projectSeries, weeksUntil, priorsForLevel, PRIORS, SCENARIO_HORIZON_WEEKS } from "./forecast.js";
import { nextLevelThreshold } from "./athlete/strengthLevel.js";
import { bmi } from "./metrics.js";
import { toLocalDateString } from "./date.js";
import { isValidSet } from "./progression.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

export const GOAL_TYPES = ["body_mass", "exercise_e1rm", "exercise_reps", "relative_strength"];
export const GOAL_STATUS = ["ACHIEVED", "AHEAD", "ON_TRACK", "BEHIND", "UNKNOWN"];
// checkGoalPlausibility's Rückgabe-`level` - "UNKNOWN" zusätzlich zu den vier README-§106-Stufen für
// den Fall, dass kein aktueller Wert vorliegt (Review-Ruling Runde 1, Punkt 3).
export const GOAL_PLAUSIBILITY_LEVELS = ["OK", "AMBITIOUS", "IMPLAUSIBLE", "UNSAFE", "UNKNOWN"];

function toMs(value) {
  return value instanceof Date ? value.getTime() : value;
}

// "YYYY-MM-DD" -> Ortszeit-Mitternacht dieses Datums (ms). Siehe forecast.js localMidnight - hier
// dupliziert, weil forecast.js sie nicht exportiert (Modul-Grenze bewusst schmal gehalten).
function localMidnight(dateStr) {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day).getTime();
}

// Kalendertag-Arithmetik (nicht `+ days * DAY_MS`) - über Date-Feldkonstruktion (Jahr/Monat/Tag +
// Offset), analog `setDate()`. Robuster als reine Millisekunden-Arithmetik bei DST-Übergängen
// (Review-Ruling Runde 1, Punkt 5b). `days` darf fraktional sein (z. B. 1,25 Wochen), wird auf ganze
// Tage gerundet.
function addDays(value, days) {
  const base = new Date(toMs(value));
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + Math.round(days)).getTime();
}

function addWeeksIso(now, weeks) {
  return toLocalDateString(new Date(addDays(now, weeks * 7)));
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export const GOAL_DIRECTIONS = ["up", "down"];

// README §106: Zielrichtung beim Anlegen aus Zielwert vs. aktuellem Wert ableiten ("Ziel unter
// aktuell" -> "down", z. B. Körpergewicht abnehmen, sonst "up"). Ohne aktuellen Wert ist die
// Richtung nur für body_mass unbekannt (null) - alle anderen Zieltypen (e1RM, Wdh., relative Kraft)
// sind Steigerungsziele und damit immer "up" (§107 Meilensteine). Wird vom Store als explizites
// `direction`-Feld am Ziel persistiert, damit es nie aus einem fehlenden `start_value` erraten wird.
export function deriveGoalDirection({ type, target_value, current }) {
  if (current == null || target_value == null) return type === "body_mass" ? null : "up";
  return target_value < current ? "down" : "up";
}

// Richtung eines gespeicherten Ziels: explizites `direction` (seit dem Fix für §106/§5) gewinnt;
// Altdatensätze ohne `direction` fallen auf den früheren Vergleich target vs. start zurück - aber
// nur, wenn `start_value` bekannt ist. Sonst (Altziel, beim Anlegen ohne Messwert gespeichert):
// body_mass -> null (unbekannt, NIE als "up" geraten - sonst würde ein Abnehmziel nach der ersten
// Wiegung über dem Ziel fälschlich als erreicht markiert), andere Typen -> "up".
export function goalDirection(goal) {
  if (GOAL_DIRECTIONS.includes(goal.direction)) return goal.direction;
  if (goal.start_value != null && goal.target_value != null) return goal.target_value < goal.start_value ? "down" : "up";
  return goal.type === "body_mass" ? null : "up";
}

// Plausibilität (auch für Entwürfe im GoalSheet): gespeicherte/explizite Richtung, sonst aus dem
// aktuellen Wert abgeleitet.
function resolveDirection(goal, current) {
  if (GOAL_DIRECTIONS.includes(goal.direction)) return goal.direction;
  if (goal.start_value != null) return goalDirection(goal);
  return deriveGoalDirection({ type: goal.type, target_value: goal.target_value, current });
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
//
// `series26` (optional): eine bereits fertige 26-Wochen-Serie ([{t, weeksAhead, value, lower, upper}]).
// Das ist der Pfad für relative_strength - es gibt dafür KEINEN eigenen Regressionsfit (eine Ratio hat
// keine e1RM-Einheit, ein `fitTrend`/`projectSeries`-Durchlauf mit kind "e1rm" würde die 0,5-kg-
// Mindestbandbreite aus §107 fälschlich auf eine ~1-große Ratio anwenden). Stattdessen baut der
// Aufrufer zwei echte 26-Wochen-Prognosen (forecastExercise/forecastBodyMass mit `horizonWeeks: 26`)
// und kombiniert sie über `forecastRelativeStrength` - das Ergebnis wird hier direkt verwendet
// (Review-Ruling Runde 1, Punkt 1). Mit `series26` wird kein `forecast`/`priors`-Fit mehr benötigt;
// `currentRatePerWeek` ist dann schlicht der erste beobachtete Wochenschritt der Serie.
export function evaluateGoal({
  goal,
  current,
  forecast,
  priors,
  now,
  currentVariationRank = null,
  goalVariationRank = null,
  series26 = null,
  // Wert, gegen den ACHIEVED geprüft wird (Default: `current`). body_mass: der 7-Tage-Mittelwert
  // (§70/§98 Test 17) - `current` darf dort für Fortschritt/Rate auf die letzte bekannte Masse
  // zurückfallen, erreicht ist das Ziel aber nur über das 7-Tage-Mittel.
  achievementValue = current,
}) {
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

  // exercise_reps: aktuelle Variante unterhalb der Zielvariante -> Rang-Fortschritt statt Bewertung.
  // Das gilt VOR der ACHIEVED-Prüfung - eine Wiederholungszahl, die zahlenmäßig reichen würde, aber
  // in einer leichteren Variante erzielt wurde, zählt nicht als erreicht (§63/§106, Review-Ruling
  // Runde 1, Punkt 4).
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

  // Unbekannte Richtung (Alt-Körpergewichtsziel ohne start_value/direction): nie ACHIEVED, keine
  // Bewertung (§106 "kein aktueller Wert" analog - ohne Richtung ist "erreicht" nicht definiert).
  if (direction == null) {
    return {
      ...base,
      status: "UNKNOWN",
      reason: "NOT_ENOUGH_DATA",
      progressPercent: 0,
      currentRatePerWeek: null,
      projectedDate: null,
      projectedDateRange: null,
    };
  }

  // ACHIEVED: direktionsbewusst, Körpergewicht ausschließlich über den (vom Aufrufer als
  // `achievementValue` übergebenen) 7-Tage-Mittelwert (§70/§98 Test 17).
  const reached =
    achievementValue != null &&
    (direction === "down" ? achievementValue <= goal.target_value : achievementValue >= goal.target_value);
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

  const hasSeries26 = Array.isArray(series26) && series26.length >= 2;
  const hasEnoughData = current != null && (hasSeries26 || forecast?.status === "OK");
  if (!hasEnoughData) {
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

  let usedSeries26;
  let currentRatePerWeek;
  if (hasSeries26) {
    usedSeries26 = series26;
    currentRatePerWeek = series26[1].value - series26[0].value;
  } else {
    const kind = goal.type === "body_mass" ? "bodyMass" : goal.type === "exercise_reps" ? "reps" : "e1rm";
    currentRatePerWeek = effectiveRate({ fit: forecast.fit, priors, kind }).bEff;
    // §107 Deckel wie in der 12-Wochen-Prognose (nur e1RM, siehe forecastExercise.ceiling).
    usedSeries26 = projectSeries({
      fit: forecast.fit,
      horizonWeeks: SCENARIO_HORIZON_WEEKS,
      priors,
      kind,
      ceiling: kind === "e1rm" ? (forecast.ceiling ?? null) : null,
      now,
    });
  }

  const weeks = weeksUntil(usedSeries26, goal.target_value, direction);
  const projectedDate = weeks.center != null ? addWeeksIso(now, weeks.center) : null;
  const projectedDateRange = {
    earliest: weeks.earliest != null ? addWeeksIso(now, weeks.earliest) : null,
    latest: weeks.latest != null ? addWeeksIso(now, weeks.latest) : null,
  };

  const wrongDirection = (direction === "up" && currentRatePerWeek <= 0) || (direction === "down" && currentRatePerWeek >= 0);

  let status;
  let reason;
  if (goal.target_date != null) {
    const targetMs = localMidnight(goal.target_date);
    const aheadThresholdMs = addDays(targetMs, -14);
    const projectedMs = projectedDate != null ? localMidnight(projectedDate) : null;
    if (projectedMs != null && projectedMs <= aheadThresholdMs) {
      status = "AHEAD";
    } else if (projectedMs != null && projectedMs <= targetMs) {
      status = "ON_TRACK";
    } else {
      status = "BEHIND";
      // "LATE": die Prognose erreicht das Ziel durchaus (innerhalb der 26-Wochen-Serie), nur später
      // als target_date - zu unterscheiden von BEYOND_HORIZON (erreicht es innerhalb 26 Wochen gar
      // nicht) und WRONG_DIRECTION (Trend zeigt in die falsche Richtung), Review-Ruling Runde 1, Punkt 5a.
      reason = projectedDate != null ? "LATE" : wrongDirection ? "WRONG_DIRECTION" : "BEYOND_HORIZON";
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
    currentRatePerWeek,
    projectedDate,
    projectedDateRange,
  };
}

// README §106 Plausibilität + §5 Sicherheitsgrenzen. Rein formelbasiert (kein Regressionsfit nötig).
// Priors werden HIER aufgelöst, nicht vom Aufrufer: body_mass nutzt immer PRIORS.bodyMass (ein
// Körpergewichtsziel hat kein Kraftniveau); alle anderen Typen nehmen ein explizites `priors`, sonst
// `priorsForLevel(level)` (fällt ohne bekanntes Level selbst auf "novice" zurück, §107). Damit kann
// der Store (bzw. jeder Aufrufer) einfach durchreichen, ohne selbst zu wissen, welcher Zieltyp welche
// Priors braucht (Review-Ruling Runde 1, Punkt 2).
//
// `current == null` (noch kein Messwert bekannt) -> "UNKNOWN" mit lauter null-Feldern statt NaN
// (Review-Ruling Runde 1, Punkt 3) - der Store legt das Ziel trotzdem an (`start_value: null`).
// Ausnahme §5: die Ziel-BMI-Grenze (< 18,5) hängt nur vom Zielwert und der Größe ab und wird deshalb
// auch ohne aktuellen Wert geprüft - ein unsicheres Ziel bleibt immer blockiert.
export function checkGoalPlausibility({ goal, current, priors, level = null, heightCm = null, now }) {
  const unsafeBmi = goal.type === "body_mass" && heightCm != null && bmi(goal.target_value, heightCm) < 18.5;

  if (current == null) {
    return {
      level: unsafeBmi ? "UNSAFE" : "UNKNOWN",
      requiredRatePerWeek: null,
      maxPlausibleRatePerWeek: null,
      earliestPlausibleDate: null,
    };
  }

  const resolvedPriors = goal.type === "body_mass" ? PRIORS.bodyMass : (priors ?? priorsForLevel(level));

  const direction = resolveDirection(goal, current);
  const delta = goal.target_value - current;
  const maxRate = maxRateForGoalType({ type: goal.type, direction, current, priors: resolvedPriors });

  const weeksRemaining = goal.target_date != null ? (localMidnight(goal.target_date) - toMs(now)) / WEEK_MS : null;
  const requiredRatePerWeek = weeksRemaining != null ? delta / weeksRemaining : null;

  const earliestWeeks = computeEarliestWeeks({ delta, halfLifeWeeks: resolvedPriors.halfLifeWeeks, maxRate });
  const earliestPlausibleDate = earliestWeeks != null ? addWeeksIso(now, earliestWeeks) : null;

  // UNSAFE (§5) - zuerst geprüft, unabhängig vom Zieldatum.
  if (goal.type === "body_mass") {
    if (unsafeBmi) {
      return { level: "UNSAFE", requiredRatePerWeek, maxPlausibleRatePerWeek: maxRate, earliestPlausibleDate };
    }
    if (direction === "down" && requiredRatePerWeek != null && Math.abs(requiredRatePerWeek) > 0.01 * current) {
      return { level: "UNSAFE", requiredRatePerWeek, maxPlausibleRatePerWeek: maxRate, earliestPlausibleDate };
    }
  }

  let plausibilityLevel;
  if (goal.target_date != null) {
    const ratio = requiredRatePerWeek != null && maxRate > 0 ? Math.abs(requiredRatePerWeek) / maxRate : Infinity;
    plausibilityLevel = ratio > 1 ? "IMPLAUSIBLE" : ratio > 0.7 ? "AMBITIOUS" : "OK";
  } else {
    plausibilityLevel = earliestPlausibleDate == null ? "IMPLAUSIBLE" : "OK";
  }

  return { level: plausibilityLevel, requiredRatePerWeek, maxPlausibleRatePerWeek: maxRate, earliestPlausibleDate };
}

// README §106/§63: aktueller Wert eines exercise_reps-Ziels = beste gültige Wiederholungszahl der
// letzten `windowDays` Tage in der Zielvariante ODER einer noch schwereren Sprosse. Eine
// Wiederholungszahl aus einer LEICHTEREN Variante zählt nicht (sonst würde ein Reps-Ziel über eine
// einfachere Variante fälschlich vorzeitig als erreicht/fortgeschritten gewertet, analog zur
// Rang-Prüfung in evaluateGoal). Geteilt von stores/projections.js (Bewertung/Erreicht-Erkennung)
// und dem GoalSheet (start_value/Plausibilität beim Anlegen), damit beide dieselbe Regel nutzen.
export function bestRepsForGoalVariation({ setLogs, exercise, variationId, now, windowDays = 28 }) {
  const goalVariation = exercise.variations.find((v) => v.id === variationId);
  if (!goalVariation) return null;

  const eligibleIds = new Set(
    exercise.variations.filter((v) => v.difficulty_rank >= goalVariation.difficulty_rank).map((v) => v.id),
  );
  const nowMs = toMs(now);
  const windowStart = nowMs - windowDays * DAY_MS;

  let best = null;
  for (const log of setLogs) {
    if (log.exercise_id !== exercise.id) continue;
    if (!eligibleIds.has(log.variation_id)) continue;
    if (!isValidSet({ technique: log.technique_score, pain: log.pain_score })) continue;
    const t = new Date(log.timestamp).getTime();
    if (t < windowStart || t > nowMs) continue;
    if (best === null || log.reps > best) best = log.reps;
  }
  return best;
}

// README §106: "wird automatisch als erreicht markiert, sobald ein gültiger Wert das Zielkriterium
// erfüllt". `currentValues[goal.id]` ist bereits die richtige Kennzahl - Vertrag des Aufrufers, nicht
// hier geprüft:
//   - body_mass: der 7-Tage-Mittelwert (§70/§98 Test 17), NIEMALS eine Einzelwiegung.
//   - exercise_reps: die beste Wiederholungszahl IN DER ZIELVARIANTE (oder einer noch schwereren
//     Sprosse) - eine Wiederholungszahl aus einer leichteren Variante darf hier nicht als `current`
//     ankommen, sonst würde ein Ziel fälschlich vorzeitig erreicht (analog zur Rangprüfung in
//     evaluateGoal, §63/§106, Review-Ruling Runde 1, Punkt 4).
export function detectAchievedGoals({ goals, currentValues, now }) {
  const achievedAt = new Date(toMs(now)).toISOString();
  const results = [];

  for (const goal of goals) {
    if (goal.achieved_at != null || goal.archived_at != null) continue;
    const current = currentValues[goal.id];
    if (current == null) continue;

    // Unbekannte Richtung (Alt-Körpergewichtsziel ohne start_value/direction) -> nie erreicht.
    const direction = goalDirection(goal);
    if (direction == null) continue;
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

  // Defensiv: ein unvollständiges/leeres Athletenmodell (fehlende Teilobjekte) darf nicht werfen,
  // sondern einfach keine Vorschläge für die betroffenen Regeln liefern (Review-Ruling Runde 1, Punkt 5c).
  const byPattern = athlete.strength?.byPattern ?? {};
  const byExercise = athlete.strength?.byExercise ?? {};
  const sex = athlete.static?.sex;
  const age = athlete.static?.age;
  const heightCm = athlete.static?.heightCm ?? null;
  // §70: der 7-Tage-Mittelwert ist die bevorzugte, tagesschwankungsärmere Körpermasse - fällt auf den
  // rohen `massKg` zurück, falls kein Mittelwert vorliegt (Review-Ruling Runde 1, Punkt 5d).
  const massKg = athlete.body?.mass7dAvgKg ?? athlete.body?.massKg ?? null;

  function push(candidate) {
    if (suggestions.length >= max) return;
    if (hasOpenGoal(existingGoals, candidate.type, candidate.exercise_id ?? null)) return;
    suggestions.push(candidate);
  }

  // (1) nächste Kraftstufe je Bewegungsmuster, für die jeweils beste Lastübung (§103 byPattern.sourceExerciseId).
  for (const pattern of Object.keys(byPattern)) {
    if (suggestions.length >= max) break;

    const patternStrength = byPattern[pattern];
    if (!patternStrength?.level || !patternStrength.sourceExerciseId || massKg == null) continue;

    const threshold = nextLevelThreshold({ pattern, level: patternStrength.level, sex, age });
    if (!threshold) continue;

    const exerciseId = patternStrength.sourceExerciseId;
    const current = byExercise[exerciseId]?.e1rmTotalKg;
    if (current == null) continue;

    const targetValue = threshold.relativeStrength * massKg;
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
    const benchPress = byExercise.dumbbell_bench_press;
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
    const pullUp = byExercise.pull_up;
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
    const pushUp = byExercise.push_up;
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
  if (suggestions.length < max && heightCm != null && massKg != null) {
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

  return suggestions.slice(0, max);
}
