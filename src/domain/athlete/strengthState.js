import { isValidSet, resolveCurrentVariation } from "../progression.js";
import { excludeDeloadSessions, getE1RMTrendPoints, getExerciseTrendSlopePerWeek } from "../progress.js";
import { estimatedOneRepMax, estimatedOneRepMaxRirAdjusted, trendConfidence } from "../metrics.js";
import { classifyRelativeStrength, classifyBodyweightReps, STRENGTH_LEVELS } from "./strengthLevel.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_DAYS = 28;
const PREFERRED_REPS_MIN = 3;
const PREFERRED_REPS_MAX = 10;

// §37/§41: nur diese beiden load_mode-Werte tragen eine externe Last, aus der ein kg-e1RM
// abgeleitet werden darf. bodyweight_plus_load/bodyweight bleiben bewusst außen vor, selbst wenn
// ein setLog dort ein load_each_kg (z. B. Zusatzgewicht am Klimmzug) trägt.
const KG_LOAD_MODES = ["external_each_hand", "external_total"];

function toValidSet(log) {
  return isValidSet({ technique: log.technique_score, pain: log.pain_score });
}

// §37: "each"-Basislast eines Satzes, je nach load_mode aus einem anderen setLog-Feld gelesen -
// external_each_hand trägt sie pro Hand (load_each_kg), external_total als Gesamtlast
// (total_external_load_kg, z. B. eine einzeln gehaltene Kurzhantel beim Goblet Squat).
function unitLoadKg(log, loadMode) {
  if (loadMode === "external_each_hand") return log.load_each_kg;
  if (loadMode === "external_total") return log.total_external_load_kg;
  return null;
}

// §38: bester Satz nach e1RM aus den übergebenen Kandidaten (bereits auf das 28-Tage-Fenster und
// - wenn vorhanden - den 3-10-Wdh-Bereich eingeschränkt). null ohne brauchbaren Kandidaten.
function pickBestSet(candidateLogs, loadMode) {
  let best = null;
  let bestE1rm = null;

  for (const log of candidateLogs) {
    const load = unitLoadKg(log, loadMode);
    if (load == null) continue;
    const e1rm = estimatedOneRepMax(load, log.reps);
    if (bestE1rm === null || e1rm > bestE1rm) {
      bestE1rm = e1rm;
      best = log;
    }
  }

  if (!best) return null;

  const load = unitLoadKg(best, loadMode);
  return {
    e1rmEachKg: bestE1rm,
    // `load_each_kg` here is generic "unit load" per unitLoadKg() above, not literally the raw
    // setLog field for external_total exercises (those store it under total_external_load_kg) -
    // it's the same value e1rmEachKg/e1rmTotalKg are built from, kept under one field name across
    // both kg-based load_modes.
    bestSet: {
      load_each_kg: load,
      reps: best.reps,
      rir: best.rir,
      timestamp: best.timestamp,
      e1rmRirAdjustedKg: estimatedOneRepMaxRirAdjusted(load, best.reps, best.rir),
    },
  };
}

// README §103 (Abschnitt zum Zeitpunkt dieses Tasks noch nicht geschrieben, siehe SDD-Plan Task 9)
// + §37-§41/§65: abgeleiteter Kraftstatus einer einzelnen Übung. null, wenn die Übung noch nie
// geloggt wurde (kein einziger roher setLog-Eintrag) - dann taucht sie gar nicht in byExercise auf.
function getExerciseState({ exercise, setLogs, validNonDeloadLogs, now, body, staticInfo }) {
  const rawLogs = setLogs.filter((log) => log.exercise_id === exercise.id);
  if (rawLogs.length === 0) return null;

  // lastTrainedAt ist bewusst fensterunabhängig und ungefiltert (§103: "jeder Log-Eintrag") -
  // anders als alle übrigen Felder unten, die auf validNonDeloadLogs/das 28-Tage-Fenster
  // eingeschränkt sind.
  const lastTrainedAt = rawLogs.reduce(
    (latest, log) => (latest === null || new Date(log.timestamp) > new Date(latest) ? log.timestamp : latest),
    null,
  );

  // §31: welche Variante zuletzt trainiert wurde - über alle rohen Logs dieser Übung, unabhängig
  // von Datenqualität/Deload/Fenster (gleiches Muster wie TrainingView.vue).
  const currentVariation = resolveCurrentVariation(exercise, rawLogs);

  const nowMs = now.getTime();
  const windowStart = nowMs - WINDOW_DAYS * DAY_MS;
  const windowValidLogs = validNonDeloadLogs.filter((log) => {
    if (log.exercise_id !== exercise.id) return false;
    const t = new Date(log.timestamp).getTime();
    return t >= windowStart && t <= nowMs;
  });

  const maxReps28d = windowValidLogs.length > 0 ? Math.max(...windowValidLogs.map((log) => log.reps)) : null;

  const isKgMode = KG_LOAD_MODES.includes(exercise.load_mode);

  let e1rmEachKg = null;
  let e1rmTotalKg = null;
  let bestSet = null;
  let e1rmConfidence = null;
  let relativeStrength = null;

  // §41: bodyweight_plus_load/bodyweight erhalten kein kg-e1RM, selbst wenn einzelne Sätze ein
  // load_each_kg (Zusatzgewicht) tragen.
  if (isKgMode) {
    const preferredSets = windowValidLogs.filter(
      (log) => log.reps >= PREFERRED_REPS_MIN && log.reps <= PREFERRED_REPS_MAX,
    );
    // §38: bevorzugt 3-10 Wdh; ohne solche Sätze fällt es auf einen beliebigen gültigen Satz im
    // Fenster zurück - dessen trendConfidence(0) ergibt automatisch "LOW".
    const candidateSets = preferredSets.length > 0 ? preferredSets : windowValidLogs;
    const picked = pickBestSet(candidateSets, exercise.load_mode);

    if (picked) {
      e1rmEachKg = picked.e1rmEachKg;
      e1rmTotalKg = exercise.load_mode === "external_each_hand" ? e1rmEachKg * 2 : e1rmEachKg;
      bestSet = picked.bestSet;
      e1rmConfidence = trendConfidence(preferredSets.length);
      if (body?.massKg != null) {
        relativeStrength = e1rmTotalKg / body.massKg;
      }
    }
  }

  let level = null;
  if (isKgMode) {
    if (relativeStrength != null) {
      level = classifyRelativeStrength({
        pattern: exercise.movement_pattern,
        relativeStrength,
        sex: staticInfo?.sex,
        age: staticInfo?.age,
      });
    }
  } else if (maxReps28d != null) {
    level = classifyBodyweightReps({
      exerciseId: exercise.id,
      variationRank: currentVariation.difficulty_rank,
      maxReps: maxReps28d,
      sex: staticInfo?.sex,
      age: staticInfo?.age,
    });
  }

  const trendSlopePerWeek = getExerciseTrendSlopePerWeek(getE1RMTrendPoints(validNonDeloadLogs, exercise.id));

  return {
    e1rmEachKg,
    e1rmTotalKg,
    bestSet,
    e1rmConfidence,
    relativeStrength,
    maxReps28d,
    currentVariationId: currentVariation.id,
    variationRank: currentVariation.difficulty_rank,
    level,
    trendSlopePerWeek,
    lastTrainedAt,
  };
}

// §39: beste Übung eines Bewegungsmusters nach e1rmTotalKg; Muster deren einzige trainierte
// Übung(en) bodyweight-only sind (z. B. vertical_pull -> pull_up) fallen auf den Bodyweight-Level
// der besten dieser Übungen zurück, mit e1rmTotalKg: null. Ohne jede Klassifikation bleibt
// level: null (nicht "untrained" - das wäre eine erfundene Aussage ohne Datenbasis).
function pickPatternBest(patternExercises, byExercise) {
  const withE1rm = patternExercises.filter((exercise) => byExercise[exercise.id].e1rmTotalKg != null);
  if (withE1rm.length > 0) {
    const best = withE1rm.reduce((a, b) => (byExercise[b.id].e1rmTotalKg > byExercise[a.id].e1rmTotalKg ? b : a));
    return {
      sourceExerciseId: best.id,
      e1rmTotalKg: byExercise[best.id].e1rmTotalKg,
      level: byExercise[best.id].level,
    };
  }

  const withLevel = patternExercises.filter((exercise) => byExercise[exercise.id].level != null);
  if (withLevel.length > 0) {
    const best = withLevel.reduce((a, b) =>
      STRENGTH_LEVELS.indexOf(byExercise[b.id].level) > STRENGTH_LEVELS.indexOf(byExercise[a.id].level) ? b : a,
    );
    return { sourceExerciseId: best.id, e1rmTotalKg: null, level: byExercise[best.id].level };
  }

  return { sourceExerciseId: patternExercises[0].id, e1rmTotalKg: null, level: null };
}

// §103: Median der (nicht-null) Pattern-Level, geordnet nach STRENGTH_LEVELS. Bei gerader Anzahl
// zählt bewusst das NIEDRIGERE der beiden mittleren Level (keine Interpolation zwischen
// Kategorien möglich) - null unter 2 bewerteten Mustern (keine sinnvolle Aussage über "insgesamt").
function medianLevel(levels) {
  if (levels.length < 2) return null;
  const sorted = [...levels].sort((a, b) => STRENGTH_LEVELS.indexOf(a) - STRENGTH_LEVELS.indexOf(b));
  return sorted[Math.floor((sorted.length - 1) / 2)];
}

// README §103 (Abschnitt zum Zeitpunkt dieses Tasks noch nicht geschrieben, siehe SDD-Plan Task 9)
// + §37-§41/§55/§65: abgeleiteter Kraftstatus für das Athletenmodell - pro Übung, pro
// Bewegungsmuster und ein Gesamtlevel. Rein lesend/pure, `now` injiziert.
//
// `benchmarks` ist Teil der gemeinsamen Eingabe-"Bag", die das Athletenmodell (Task 9) an alle
// seine Ableitungsfunktionen reicht, wird von dieser Funktion aber (noch) nicht konsumiert - die
// Körpermasse kommt bereits fertig aufgelöst über `body` (siehe bodyState.js) herein.
export function getStrengthState({ setLogs, sessions, benchmarks, exercises, body, static: staticInfo, now }) {
  const nonDeloadLogs = excludeDeloadSessions(setLogs, sessions);
  const validNonDeloadLogs = nonDeloadLogs.filter(toValidSet);

  const byExercise = {};
  for (const exercise of exercises) {
    const state = getExerciseState({ exercise, setLogs, validNonDeloadLogs, now, body, staticInfo });
    if (state) byExercise[exercise.id] = state;
  }

  const byPattern = {};
  const patterns = [...new Set(exercises.map((exercise) => exercise.movement_pattern))];
  for (const pattern of patterns) {
    const patternExercises = exercises.filter(
      (exercise) => exercise.movement_pattern === pattern && byExercise[exercise.id],
    );
    if (patternExercises.length === 0) continue;
    byPattern[pattern] = pickPatternBest(patternExercises, byExercise);
  }

  const levels = Object.values(byPattern)
    .map((entry) => entry.level)
    .filter((level) => level != null);

  return { byExercise, byPattern, overallLevel: medianLevel(levels) };
}
