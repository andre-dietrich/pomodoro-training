import { defineStore } from "pinia";
import { useTrainingLogStore } from "./trainingLog.js";
import { useAthleteStore } from "./athlete.js";
import { useGoalsStore } from "./goals.js";
import { EXERCISES } from "../data/exercises.js";
import {
  forecastExercise,
  forecastBodyMass,
  forecastRelativeStrength,
  priorsForLevel,
  levelFromExperience,
  PRIORS,
  SCENARIO_HORIZON_WEEKS,
} from "../domain/forecast.js";
import { evaluateGoal, detectAchievedGoals, bestRepsForGoalVariation } from "../domain/goals.js";
import { buildScenario } from "../domain/scenario.js";
import { nextLevelThreshold } from "../domain/athlete/strengthLevel.js";
import { resolveCurrentVariation } from "../domain/progression.js";
import { toLocalDateString } from "../domain/date.js";
import { e1rmApplies } from "../domain/metrics.js";

// README §107 (12-Wochen-Prognose + 26-Wochen-Szenario), §106 (Zielmodell), §58 (Adherence).
// Verdrahtet die reinen Domain-Bausteine (forecast.js/goals.js/scenario.js, Aufgaben 14-17) mit den
// echten Stores - einziger Ort, der sowohl trainingLog/athlete/goals liest als auch die
// Prognosen/Ziel-Bewertungen/das Szenario ableitet (CLAUDE.md: nur stores/ fasst db/ und domain/
// zusammen). `recompute()` ist bewusst memoisiert (Schritt 2 unten) - die volle Prognose-Kette ist
// nicht ganz billig und die zugrunde liegenden Daten ändern sich nicht bei jedem Render.


// §107 Prio-Reihenfolge für den "Heute"-Chip: der schlechteste Status gewinnt. ACHIEVED/UNKNOWN
// sind reine Restkategorien - sie werden nur Headline, wenn kein Ziel BEHIND/AHEAD/ON_TRACK ist.
const HEADLINE_STATUS_PRIORITY = ["BEHIND", "AHEAD", "ON_TRACK", "ACHIEVED", "UNKNOWN"];

function latestSetLogTimestamp(setLogs) {
  if (setLogs.length === 0) return null;
  return setLogs.reduce((latest, log) => (latest == null || log.timestamp > latest ? log.timestamp : latest), null);
}

function latestMeasurementDate(bodyMeasurements) {
  if (bodyMeasurements.length === 0) return null;
  return bodyMeasurements.reduce((latest, m) => (latest == null || m.date > latest ? m.date : latest), null);
}

// Ändert sich mit jeder Zielmutation (angelegt/archiviert/erreicht/bearbeitet) - Teil des Memo-Keys
// unten, da `goals.length` allein z. B. ein `markAchieved()` ohne Längenänderung übersähe. Fix
// round 1 (Review): deckt jetzt jedes Feld ab, das `recompute()`/`evaluateGoal` tatsächlich liest
// (`target_date` fließt in `weeksRemaining`/AHEAD-ON_TRACK-BEHIND ein, `type`/`exercise_id`/
// `variation_id` bestimmen `current`/Rang-Vergleich, `start_value` die Zielrichtung/den Fortschritt)
// - vorher fehlte z. B. `target_date`, wodurch ein `goals.update({..., target_date})` unbemerkt
// geblieben wäre.
function goalsStamp(goals) {
  return goals
    .map(
      (g) =>
        `${g.id}:${g.type}:${g.exercise_id ?? ""}:${g.variation_id ?? ""}:${g.target_value}:${g.target_date ?? ""}:${g.start_value ?? ""}:${g.direction ?? ""}:${g.achieved_at ?? ""}:${g.archived_at ?? ""}`,
    )
    .join(",");
}

function resolveLevel({ athlete, exerciseId, experienceLevel }) {
  return athlete.strength.byExercise[exerciseId]?.level ?? athlete.strength.overallLevel ?? experienceLevel;
}

// §107 "Deckel...die nächste Kraftstufen-Schwelle (§103) × 1,15" - optionale physiologische
// Obergrenze für die Prognose, damit sie nicht über eine noch nicht erreichte Kraftstufe
// hinausschießt. Ohne bekannte Körpermasse oder ohne weitere Kraftstufe (bereits "advanced"/
// Bewegungsmuster ohne Standardwerte) gibt es keinen Deckel.
// Nur für e1RM-Prognosen (Last in kg) - eine Wiederholungsprognose (bodyweight_ladder) bekommt nie
// einen kg-Deckel, auch wenn sie dasselbe Bewegungsmuster teilt (Final-Review M7).
function computeCeiling({ exercise, level, sex, age, massKg }) {
  if (massKg == null || exercise.progression_type === "bodyweight_ladder" || !e1rmApplies(exercise)) return null;
  const threshold = nextLevelThreshold({ pattern: exercise.movement_pattern, level, sex, age });
  if (!threshold) return null;
  return threshold.relativeStrength * massKg * 1.15;
}

// body_mass: 7-Tage-Mittel (§70), sonst die letzte bekannte Masse (Messung/Benchmark/Profil, siehe
// athlete/bodyState.js) - neue Nutzer haben nach dem Onboarding nur den Profilwert. Erreicht wird
// ein Körpergewichtsziel trotzdem ausschließlich über das 7-Tage-Mittel (achievementValueForGoal).
function currentValueForGoal({ goal, athlete, setLogs, now }) {
  if (goal.type === "body_mass") return athlete.body.mass7dAvgKg ?? athlete.body.massKg ?? null;
  if (goal.type === "exercise_e1rm") return athlete.strength.byExercise[goal.exercise_id]?.e1rmTotalKg ?? null;
  if (goal.type === "relative_strength") return athlete.strength.byExercise[goal.exercise_id]?.relativeStrength ?? null;
  if (goal.type === "exercise_reps") {
    const exercise = EXERCISES.find((e) => e.id === goal.exercise_id);
    if (!exercise) return null;
    return bestRepsForGoalVariation({ setLogs, exercise, variationId: goal.variation_id, now });
  }
  return null;
}

// §70/§98 Test 17: der Wert, gegen den "erreicht" geprüft wird - bei body_mass nur das 7-Tage-Mittel.
function achievementValueForGoal({ goal, athlete, current }) {
  if (goal.type === "body_mass") return athlete.body.mass7dAvgKg ?? null;
  return current;
}

function buildTodayChip(goalEvaluations) {
  if (goalEvaluations.length === 0) return null;

  const total = goalEvaluations.length;
  const onTrack = goalEvaluations.filter((g) => g.status === "ON_TRACK" || g.status === "AHEAD").length;
  const behind = goalEvaluations.filter((g) => g.status === "BEHIND").length;

  let headline = null;
  for (const status of HEADLINE_STATUS_PRIORITY) {
    headline = goalEvaluations.find((g) => g.status === status) ?? null;
    if (headline) break;
  }

  return { total, onTrack, behind, headline };
}

export const useProjectionsStore = defineStore("projections", {
  state: () => ({
    byExercise: {},
    bodyMass: null,
    goals: [],
    scenario: null,
    todayChip: null,
    computedKey: null,
  }),
  actions: {
    async recompute({ now = new Date() } = {}) {
      const trainingLog = useTrainingLogStore();
      const athleteStore = useAthleteStore();
      const goalsStore = useGoalsStore();

      // Fix round 1 (Review): vorher nur geladen, wenn `trainingLog.loaded` noch false war - in
      // der echten App hat aber praktisch jede View trainingLog bereits vorher geladen, wodurch
      // goals/profile/equipment hier NIE geladen worden wären und athleteStore.profile auf das
      // leere Modell zurückgefallen wäre. `trainingLog.load()` ist über `loadPromise` memoisiert
      // (auch der `trainingLog.load()`-Aufruf innerhalb `athleteStore.ensure()` trifft dieselbe
      // gecachte Promise), `goalsStore.load()`/`athleteStore.ensure()` sind günstig genug, um sie
      // unbedingt bei jedem recompute() erneut aufzurufen - der Memo-Key unten verhindert trotzdem
      // jede teure Neuberechnung, wenn sich an den geladenen Daten nichts geändert hat.
      await Promise.all([trainingLog.load(), goalsStore.load(), athleteStore.ensure()]);

      const setLogs = trainingLog.setLogs;
      const bodyMeasurements = trainingLog.bodyMeasurements;
      const goalItems = goalsStore.items;
      const athlete = athleteStore.profile;

      const key = [
        setLogs.length,
        latestSetLogTimestamp(setLogs),
        bodyMeasurements.length,
        latestMeasurementDate(bodyMeasurements),
        goalItems.length,
        goalsStamp(goalItems),
        toLocalDateString(now),
        athlete.provenance.version,
      ].join("|");

      if (key === this.computedKey) return;

      const massKg = athlete.body.mass7dAvgKg ?? athlete.body.massKg ?? null;
      const sex = athlete.static.sex;
      const age = athlete.static.age;
      const experienceLevel = levelFromExperience(athlete.static.trainingExperience);

      // (3) je Übung mit mindestens einem Log: 12-Wochen-Prognose (byExercise) + eigene
      // 26-Wochen-Variante fürs Szenario (§107).
      const byExercise = {};
      const byExercise26 = {};
      const exercisesWithLogs = EXERCISES.filter((exercise) => setLogs.some((log) => log.exercise_id === exercise.id));

      for (const exercise of exercisesWithLogs) {
        const logsOfExercise = setLogs.filter((log) => log.exercise_id === exercise.id);
        const level = resolveLevel({ athlete, exerciseId: exercise.id, experienceLevel });
        const currentVariationId =
          athlete.strength.byExercise[exercise.id]?.currentVariationId ?? resolveCurrentVariation(exercise, logsOfExercise).id;
        const ceiling = computeCeiling({ exercise, level, sex, age, massKg });

        const forecast12 = forecastExercise({ setLogs, exercise, currentVariationId, level, ceiling, now });
        // §41: keine e1RM-Prognose für Übungen ohne kg-e1RM - sie erscheinen gar nicht in der Auswahl.
        if (forecast12.status === "NOT_APPLICABLE") continue;
        byExercise[exercise.id] = forecast12;
        byExercise26[exercise.id] = forecastExercise({
          setLogs,
          exercise,
          currentVariationId,
          level,
          ceiling,
          now,
          horizonWeeks: SCENARIO_HORIZON_WEEKS,
        });
      }

      const heightCm = athlete.static.heightCm;
      const bodyMass = forecastBodyMass({ measurements: bodyMeasurements, heightCm, now });
      const bodyMass26 = forecastBodyMass({
        measurements: bodyMeasurements,
        heightCm,
        now,
        horizonWeeks: SCENARIO_HORIZON_WEEKS,
      });

      // (4) offene Ziele bewerten.
      const openGoals = goalItems.filter((g) => g.achieved_at == null && g.archived_at == null);
      const currentValues = {};
      const goalEvaluations = [];

      for (const goal of openGoals) {
        const current = currentValueForGoal({ goal, athlete, setLogs, now });
        const achievementValue = achievementValueForGoal({ goal, athlete, current });
        currentValues[goal.id] = achievementValue;

        const level = resolveLevel({ athlete, exerciseId: goal.exercise_id, experienceLevel });
        const priors = goal.type === "body_mass" ? PRIORS.bodyMass : priorsForLevel(level);

        let forecast = null;
        let series26 = null;
        if (goal.type === "body_mass") {
          forecast = bodyMass;
        } else if (goal.type === "exercise_e1rm" || goal.type === "exercise_reps") {
          forecast = byExercise[goal.exercise_id] ?? null;
        } else if (goal.type === "relative_strength") {
          const ex26 = byExercise26[goal.exercise_id] ?? null;
          series26 = forecastRelativeStrength({ exerciseForecast: ex26, bodyMassForecast: bodyMass26, currentBodyMassKg: massKg });
        }

        const exerciseDef = EXERCISES.find((e) => e.id === goal.exercise_id);
        const currentVariationRank = athlete.strength.byExercise[goal.exercise_id]?.variationRank ?? null;
        const goalVariationRank = exerciseDef?.variations.find((v) => v.id === goal.variation_id)?.difficulty_rank ?? null;

        const evaluation = evaluateGoal({
          goal,
          current,
          forecast,
          priors,
          now,
          currentVariationRank,
          goalVariationRank,
          series26,
          achievementValue,
        });

        goalEvaluations.push({ goal, ...evaluation });
      }

      // (5) automatisch erreichte Ziele markieren (§106).
      const achieved = detectAchievedGoals({ goals: openGoals, currentValues, now });
      for (const { goalId, achieved_at } of achieved) {
        await goalsStore.markAchieved(goalId, achieved_at);
      }

      // (6) 26-Wochen-Szenario (§107).
      const scenario = buildScenario({
        forecasts: { byExercise: byExercise26, bodyMass: bodyMass26 },
        goals: goalEvaluations,
        athlete,
        exercises: EXERCISES,
        adherence28d: athlete.trainingStatus.adherence28d,
        plateauSuspected: athlete.readiness.plateauSuspectedFor.length > 0,
        now,
      });

      // (7) "Heute"-Chip.
      const todayChip = buildTodayChip(goalEvaluations);

      this.byExercise = byExercise;
      this.bodyMass = bodyMass;
      this.goals = goalEvaluations;
      this.scenario = scenario;
      this.todayChip = todayChip;
      this.computedKey = key;
    },
  },
});
