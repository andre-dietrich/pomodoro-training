// README §107 Abschnitt „Szenario 'Wenn du so weitermachst'" + §106 Zielmodell (Meilenstein 1) +
// §58 Adherence Score (Rate-Dämpfung/Unterdrückung) + §53 Plateau-Erkennung (Unterdrückung). Pure,
// framework-free: no Vue/Pinia imports (CLAUDE.md). Baut auf forecast.js (Aufgabe 14/15) und
// athlete/strengthLevel.js (Aufgabe 6) auf - Domain-Schicht kennt weder Stores noch db/.
//
// Modell (§107): die Prognosen (byExercise/bodyMass, jeweils bereits mit horizonWeeks: 26 gebaut,
// siehe SCENARIO_HORIZON_WEEKS in forecast.js) werden hier NICHT unverändert übernommen - die
// Adhärenz dämpft den beobachteten Wochentrend (nie verstärkt ihn, §58: "wirkt nie
// leistungssteigernd"), deshalb wird jede Serie mit dem skalierten `slopePerWeek` neu über
// `projectSeries` aufgebaut. §107: "Werte ausschließlich als Bereich je 4-Wochen-Block - kein
// Einzelwert jenseits Woche 12" - Buckets tragen deshalb nur {lower, upper}, nie `value`.

import { projectSeries, weeksUntil, priorsForLevel, PRIORS, SCENARIO_HORIZON_WEEKS } from "./forecast.js";
import { nextLevelThreshold } from "./athlete/strengthLevel.js";
import { bmi } from "./metrics.js";
import { goalDirection } from "./goals.js";

const BUCKET_WEEKS = [4, 8, 12, 16, 20, 24, 26];
const RELATIVE_STRENGTH_RATIOS = [0.5, 0.75, 1.0, 1.25];
const REPS_THRESHOLDS = [5, 10, 15, 20];
const BMI_THRESHOLDS = [30, 25];
const MAX_MILESTONES = 6;
const LOW_ADHERENCE_THRESHOLD = 0.6;
const ADHERENCE_REFERENCE = 0.8;

function suppressed(reason, adherenceFactor) {
  return {
    status: "SUPPRESSED",
    reason,
    horizonWeeks: SCENARIO_HORIZON_WEEKS,
    adherenceFactor,
    buckets: [],
    milestones: [],
  };
}

// §107: "Rate = b × min(1, Adherence_28d / 0,8)". Adherence null (z.B. noch keine Sessions) zählt
// als 0 - deckt sich mit der Unterdrückungsregel darunter, die dann ohnehin greift.
function computeAdherenceFactor(adherence28d) {
  return Math.min(1, (adherence28d ?? 0) / ADHERENCE_REFERENCE);
}

function pushMilestone(list, kind, labelKey, params, weeks) {
  if (weeks?.earliest == null) return;
  list.push({
    weekRange: { earliest: weeks.earliest, latest: weeks.latest ?? null },
    kind,
    labelKey,
    params,
  });
}

// README §106: Zielrichtung - Körpergewicht kann sowohl ab- als auch zunehmen (gespeichertes
// `direction`, Altziele: start vs. target; unbekannt -> kein Meilenstein), alle anderen Zieltypen
// (§107 Meilenstein-Liste: nächste Kraftstufe, relative Kraft, Wdh.) sind immer aufwärts gerichtet.
function goalMilestoneKeyAndDirection(goal) {
  if (goal.type === "body_mass") {
    const direction = goalDirection(goal);
    return { key: direction != null ? "bodyMass" : null, direction };
  }
  if (goal.type === "exercise_e1rm" || goal.type === "exercise_reps") {
    return { key: `exercise:${goal.exercise_id}`, direction: "up" };
  }
  // relative_strength: kein eigener Serien-Key in diesem Szenario (nur bodyMass/bmi/exercise:<id>,
  // §107) - ein solches Ziel liefert hier bewusst keinen Meilenstein.
  return { key: null, direction: "up" };
}

// (1) offene Ziele (§106) - `goals` sind bereits ausgewertete GoalStatus-Objekte ({goal, ...evaluateGoal}),
// nur `achieved_at == null && archived_at == null` zählt als offen.
function goalMilestones({ goals, seriesByKey }) {
  const milestones = [];
  for (const entry of goals) {
    const goal = entry?.goal;
    if (!goal || goal.achieved_at != null || goal.archived_at != null) continue;

    const { key, direction } = goalMilestoneKeyAndDirection(goal);
    const series = key != null ? seriesByKey[key] : null;
    if (!series) continue;

    const weeks = weeksUntil(series, goal.target_value, direction);
    pushMilestone(milestones, "goal", "scenario.milestone.goal", { goalId: goal.id, targetValue: goal.target_value, type: goal.type }, weeks);
  }
  return milestones;
}

// (2) nächste Kraftstufe (§103/§107) - nur für Lastübungen (kind "e1rm"): das Kraftlevel selbst
// stammt aus relativer Kraft, ein Wiederholungs-Level (bodyweight_ladder) hat keine dazu passende
// e1RM-Serie, gegen die sich `nextLevelThreshold`s e1RM-Zielwert sinnvoll prüfen ließe.
function levelMilestones({ exerciseSeries, athlete, exercises, massKg, sex, age }) {
  const milestones = [];
  for (const [exerciseId, entry] of Object.entries(exerciseSeries)) {
    if (entry.kind !== "e1rm") continue;
    const level = athlete?.strength?.byExercise?.[exerciseId]?.level;
    if (!level) continue;
    const exerciseDef = exercises.find((e) => e.id === exerciseId);
    if (!exerciseDef) continue;

    const threshold = nextLevelThreshold({ pattern: exerciseDef.movement_pattern, level, sex, age });
    if (!threshold || massKg == null) continue;

    const target = threshold.relativeStrength * massKg;
    const weeks = weeksUntil(entry.series, target, "up");
    pushMilestone(milestones, "level", "scenario.milestone.level", { exerciseId, level: threshold.level }, weeks);
  }
  return milestones;
}

// (3) relative Kraft (§107) - ausschließlich KH-Bankdrücken, Schwellen oberhalb der aktuellen
// relativen Kraft.
function relativeStrengthMilestones({ exerciseSeries, athlete, massKg }) {
  const milestones = [];
  const entry = exerciseSeries.dumbbell_bench_press;
  if (!entry || entry.kind !== "e1rm" || massKg == null) return milestones;

  const currentRelative = athlete?.strength?.byExercise?.dumbbell_bench_press?.relativeStrength;
  if (currentRelative == null) return milestones;

  for (const ratio of RELATIVE_STRENGTH_RATIOS) {
    if (ratio <= currentRelative) continue;
    const target = ratio * massKg;
    const weeks = weeksUntil(entry.series, target, "up");
    pushMilestone(milestones, "relative", "scenario.milestone.relative", { exerciseId: "dumbbell_bench_press", ratio }, weeks);
  }
  return milestones;
}

// (4) Wiederholungsschwellen + nächste Variante (§63/§107) - nur für Körpergewichtsübungen
// (kind "reps"). `nextVariation` kommt unskaliert direkt aus der 26-Wochen-Prognose (forecast.js
// berechnet sie intern immer über eine eigene 26-Wochen-Serie, unabhängig vom Adherence-Faktor
// dieses Szenarios) - eine eigene, adhärenzskalierte Variantenwechsel-Prognose ist nicht Teil der
// Aufgabenstellung. Beide Meilensteinarten teilen sich `kind: "reps"` (README §107 kennt für
// "nächste Variante" keinen eigenen Meilenstein-Typ, nur einen eigenen labelKey).
function repsMilestones({ exerciseSeries, athlete, forecastsByExercise }) {
  const milestones = [];
  for (const [exerciseId, entry] of Object.entries(exerciseSeries)) {
    if (entry.kind !== "reps") continue;

    const best = athlete?.strength?.byExercise?.[exerciseId]?.maxReps28d ?? -Infinity;
    for (const reps of REPS_THRESHOLDS) {
      if (reps <= best) continue;
      const weeks = weeksUntil(entry.series, reps, "up");
      pushMilestone(milestones, "reps", "scenario.milestone.reps", { exerciseId, reps }, weeks);
    }

    const nextVariation = forecastsByExercise?.[exerciseId]?.nextVariation;
    if (nextVariation?.weeks?.earliest != null) {
      pushMilestone(milestones, "reps", "scenario.milestone.nextVariation", { exerciseId, variationId: nextVariation.variationId }, nextVariation.weeks);
    }
  }
  return milestones;
}

// (5) BMI abwärts (§107) - nur wenn aktuell oberhalb der jeweiligen Schwelle.
function bmiMilestones({ seriesByKey, massKg, heightCm }) {
  const milestones = [];
  const bmiSeries = seriesByKey.bmi;
  if (!bmiSeries || massKg == null || heightCm == null) return milestones;

  const currentBmi = bmi(massKg, heightCm);
  for (const threshold of BMI_THRESHOLDS) {
    if (currentBmi <= threshold) continue;
    const weeks = weeksUntil(bmiSeries, threshold, "down");
    pushMilestone(milestones, "bmi", "scenario.milestone.bmi", { bmi: threshold }, weeks);
  }
  return milestones;
}

function buildMilestones({ seriesByKey, exerciseSeries, goals, athlete, exercises, forecastsByExercise }) {
  // Fix round 1 (Review): "level"/"relative" Meilensteine leiten ihr Ziel-e1RM über
  // `threshold.relativeStrength × massKg` her - `relativeStrength` selbst wird in
  // `athlete/strengthState.js` als `e1rmTotalKg / body.massKg` berechnet (der aktuelle Rohwert, KEIN
  // 7-Tage-Mittel). Für Konsistenz mit genau diesem Wert muss hier dieselbe Basis (`massKg`)
  // verwendet werden, sonst würde ein Zielwert entstehen, der zur bereits gespeicherten
  // `relativeStrength` nicht mehr passt. Die BMI-Meilensteine bleiben beim 7-Tage-Mittel
  // (`mass7dAvgKg`), weil die gesamte Körpergewichts-/BMI-Prognose (§70/§107) durchgängig darauf
  // aufbaut (siehe forecastBodyMass/getBodyMassSeries).
  const strengthMassKg = athlete?.body?.massKg ?? null;
  const bmiMassKg = athlete?.body?.mass7dAvgKg ?? athlete?.body?.massKg ?? null;
  const heightCm = athlete?.static?.heightCm ?? null;
  const sex = athlete?.static?.sex ?? null;
  const age = athlete?.static?.age ?? null;

  const milestones = [
    ...goalMilestones({ goals, seriesByKey }),
    ...levelMilestones({ exerciseSeries, athlete, exercises, massKg: strengthMassKg, sex, age }),
    ...relativeStrengthMilestones({ exerciseSeries, athlete, massKg: strengthMassKg }),
    ...repsMilestones({ exerciseSeries, athlete, forecastsByExercise }),
    ...bmiMilestones({ seriesByKey, massKg: bmiMassKg, heightCm }),
  ];

  // README §107: "immer als Wochenbereich, maximal 6, früheste zuerst".
  milestones.sort((a, b) => a.weekRange.earliest - b.weekRange.earliest);
  return milestones.slice(0, MAX_MILESTONES);
}

// README §107 „Szenario 'Wenn du so weitermachst'": 26-Wochen-Horizont, Rate mit dem
// Adherence-Faktor gedämpft, Werte ausschließlich als Bereich je 4-Wochen-Block. Entfällt bei
// Adherence < 60% (§58), PLATEAU_SUSPECTED (§53) oder wenn keine Serie mindestens MEDIUM-Konfidenz
// hat (§52) - Serien mit Konfidenz LOW werden dafür einfach ausgeschlossen, nicht das ganze
// Szenario unterdrückt (nur wenn am Ende gar nichts übrig bleibt).
export function buildScenario({
  forecasts,
  goals = [],
  athlete,
  exercises = [],
  adherence28d,
  plateauSuspected = false,
  now = new Date(),
}) {
  const adherenceFactor = computeAdherenceFactor(adherence28d);

  if (adherence28d == null || adherence28d < LOW_ADHERENCE_THRESHOLD) {
    return suppressed("LOW_ADHERENCE", adherenceFactor);
  }
  if (plateauSuspected) {
    return suppressed("PLATEAU", adherenceFactor);
  }

  const seriesByKey = {};
  const exerciseSeries = {};

  const bodyMassForecast = forecasts?.bodyMass ?? null;
  if (bodyMassForecast?.status === "OK" && bodyMassForecast.confidence !== "LOW") {
    const series = projectSeries({
      fit: { ...bodyMassForecast.fit, slopePerWeek: bodyMassForecast.fit.slopePerWeek * adherenceFactor },
      horizonWeeks: SCENARIO_HORIZON_WEEKS,
      priors: PRIORS.bodyMass,
      kind: "bodyMass",
      now,
    });
    seriesByKey.bodyMass = series;

    const heightCm = athlete?.static?.heightCm ?? null;
    if (heightCm != null) {
      seriesByKey.bmi = series.map((p) => ({
        ...p,
        value: bmi(p.value, heightCm),
        lower: bmi(p.lower, heightCm),
        upper: bmi(p.upper, heightCm),
      }));
    }
  }

  const byExercise = forecasts?.byExercise ?? {};
  for (const [exerciseId, forecast] of Object.entries(byExercise)) {
    if (forecast?.status !== "OK" || forecast.confidence === "LOW") continue;

    const level = athlete?.strength?.byExercise?.[exerciseId]?.level ?? athlete?.strength?.overallLevel ?? null;
    const priors = priorsForLevel(level);
    const series = projectSeries({
      fit: { ...forecast.fit, slopePerWeek: forecast.fit.slopePerWeek * adherenceFactor },
      horizonWeeks: SCENARIO_HORIZON_WEEKS,
      priors,
      kind: forecast.kind,
      // §107 Deckel wie in der 12-Wochen-Prognose (nur e1RM, siehe forecastExercise).
      ceiling: forecast.ceiling ?? null,
      now,
    });

    const key = `exercise:${exerciseId}`;
    seriesByKey[key] = series;
    exerciseSeries[exerciseId] = { kind: forecast.kind, series };
  }

  if (Object.keys(seriesByKey).length === 0) {
    return suppressed("LOW_CONFIDENCE", adherenceFactor);
  }

  const buckets = BUCKET_WEEKS.map((weeksAhead) => ({
    weeksAhead,
    byKey: Object.fromEntries(
      Object.entries(seriesByKey).map(([key, series]) => {
        const point = series[weeksAhead];
        return [key, { lower: point.lower, upper: point.upper }];
      }),
    ),
  }));

  const milestones = buildMilestones({ seriesByKey, exerciseSeries, goals, athlete, exercises, forecastsByExercise: byExercise });

  return {
    status: "OK",
    horizonWeeks: SCENARIO_HORIZON_WEEKS,
    adherenceFactor,
    buckets,
    milestones,
  };
}
