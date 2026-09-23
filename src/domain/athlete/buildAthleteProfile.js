import { getBodyState } from "./bodyState.js";
import { getStrengthState } from "./strengthState.js";
import { getTrainingStatus } from "./trainingStatus.js";
import { getReadiness } from "./readiness.js";
import { detectPlateau, detectDeloadNeeded } from "../benchmark.js";
import { getE1RMTrendPoints, excludeDeloadSessions } from "../progress.js";
import { toLocalDateString } from "../date.js";
import { emptyAthleteProfile } from "./athleteProfile.js";

// §37/§103: nur Übungen mit einer regulären Lastprogression (im Gegensatz zu
// `progression_type: "bodyweight_ladder"`, deren Fortschritt über Wiederholungen statt über ein
// e1RM läuft) haben einen sinnvollen e1RM-Trend für Plateau-/Deload-Erkennung.
const LOAD_PROGRESSION_TYPE = "load";

const DAY_MS = 24 * 60 * 60 * 1000;
const READINESS_HIGH_CONFIDENCE_WINDOW_DAYS = 7;
const READINESS_HIGH_CONFIDENCE_MIN_LOGS = 3;

// Volle Kalenderjahre zwischen einem "YYYY-MM-DD"-Datum und `now`. Beide Seiten werden wie überall
// in src/domain/* als UTC-Mitternacht geparst (siehe bodyState.js), damit die Zeitzone des
// Aufrufers keine Rolle spielt.
function fullYearsSince(dateStr, now) {
  const from = new Date(dateStr);
  const to = new Date(toLocalDateString(now));

  let years = to.getUTCFullYear() - from.getUTCFullYear();
  const toIsBeforeAnniversary =
    to.getUTCMonth() < from.getUTCMonth() ||
    (to.getUTCMonth() === from.getUTCMonth() && to.getUTCDate() < from.getUTCDate());
  if (toIsBeforeAnniversary) years -= 1;

  return Math.max(0, years);
}

// README §103: Alter ist im Profil keine statische Angabe - mit `age_recorded_at` wird es um die
// seither vollständig vergangenen Jahre fortgeschrieben (Konfidenz HIGH), ohne dieses Feld bleibt
// nur der zuletzt gespeicherte Rohwert (Konfidenz LOW, kein Raten).
function buildStatic(profile, now) {
  let age = profile.age ?? null;
  let ageConfidence = "LOW";

  if (profile.age_recorded_at != null && profile.age != null) {
    age = profile.age + fullYearsSince(profile.age_recorded_at, now);
    ageConfidence = "HIGH";
  }

  return {
    age,
    ageConfidence,
    sex: profile.sex_for_reference_data ?? "unspecified",
    heightCm: profile.height_cm ?? null,
    trainingExperience: profile.training_experience ?? null,
    primaryGoal: profile.primary_goal ?? null,
  };
}

function latestDate(records) {
  if (records.length === 0) return null;
  return records.map((record) => record.date).sort().at(-1);
}

function latestTimestamp(setLogs) {
  if (setLogs.length === 0) return null;
  return setLogs.map((log) => log.timestamp).sort().at(-1);
}

function buildProvenanceInputs({ profile, bodyMeasurements, benchmarks, setLogs, recoveryLogs }) {
  return {
    profileUpdatedAt: profile?.updated_at ?? null,
    lastMeasurementDate: latestDate(bodyMeasurements),
    lastBenchmarkDate: latestDate(benchmarks),
    setLogCount: setLogs.length,
    recoveryLogCount: recoveryLogs.length,
  };
}

// Deterministischer Memo-Key: ändert sich, sobald sich irgendeine der Eingaben ändert, die in das
// Athletenmodell einfließen (neuer Satz, neue Messung, neuer Benchmark, neues Recovery-Log,
// Profiländerung, oder schlicht ein neuer `now`-Zeitpunkt).
// Review-Fund Task 10 (§103): ein neuer Benchmark-Eintrag (z.B. neues Körpergewicht ohne neue
// Messung) hat sonst keinerlei Auswirkung auf den Memo-Key, obwohl er in `getBodyState` als
// Gewichtsquelle einfließen kann - `benchmarks.length`/`lastBenchmarkDate` gehören deshalb mit rein.
function buildVersion({ builtAt, inputs, bodyMeasurements, benchmarks, setLogs }) {
  return [
    builtAt,
    inputs.setLogCount,
    latestTimestamp(setLogs),
    bodyMeasurements.length,
    inputs.lastMeasurementDate,
    benchmarks.length,
    inputs.lastBenchmarkDate,
    inputs.recoveryLogCount,
    inputs.profileUpdatedAt,
  ].join("|");
}

// Review-Fund Task 10 (§103, Konfidenz-Formel controller ruling): Anzahl Recovery-Logs innerhalb
// eines rollierenden Fensters von `windowDays` Tagen bis einschließlich heute - Grundlage für
// `confidence.readiness` (mehr als nur der heutige Log nötig für HIGH).
function countRecentRecoveryLogs(recoveryLogs, now, windowDays) {
  const todayStr = toLocalDateString(now);
  const windowStartStr = toLocalDateString(new Date(now.getTime() - (windowDays - 1) * DAY_MS));
  return recoveryLogs.filter((log) => log.date >= windowStartStr && log.date <= todayStr).length;
}

// Review-Fund Task 10 (§103, controller ruling): `confidence.strength` ist LOW ohne Gesamtlevel,
// HIGH sobald mindestens eine Übung mit HIGH-Konfidenz-e1RM (§65 trendConfidence) klassifiziert
// ist, sonst MEDIUM (Gesamtlevel vorhanden, aber auf dünnerer Datenbasis).
function computeStrengthConfidence(strength) {
  if (strength.overallLevel == null) return "LOW";
  const hasHighConfidenceExercise = Object.values(strength.byExercise).some(
    (exercise) => exercise.e1rmConfidence === "HIGH",
  );
  return hasHighConfidenceExercise ? "HIGH" : "MEDIUM";
}

// Review-Fund Task 10 (§103, controller ruling): `confidence.readiness` ist LOW ohne heutigen Log,
// HIGH mit heutigem Log UND mindestens 3 Recovery-Logs in den letzten 7 Tagen (§54 "es geht um
// Trends"), sonst MEDIUM (heute geloggt, aber (noch) keine belastbare Kurzzeit-Historie).
function computeReadinessConfidence(readiness, recoveryLogs, now) {
  if (!readiness.todayLogged) return "LOW";
  const recentCount = countRecentRecoveryLogs(recoveryLogs, now, READINESS_HIGH_CONFIDENCE_WINDOW_DAYS);
  return recentCount >= READINESS_HIGH_CONFIDENCE_MIN_LOGS ? "HIGH" : "MEDIUM";
}

// README §103 + §53/§55: pro Übung mit Lastprogression, ob ein Plateau vermutet oder ein Deload
// empfohlen wird - auf Basis des e1RM-Trends dieser Übung (ohne Deload-Sessions, §55).
function getFlaggedExercises({ exercises, setLogs, sessions, recoveryLogs, adherenceRatio, now }) {
  const deloadRecommendedFor = [];
  const plateauSuspectedFor = [];

  for (const exercise of exercises) {
    if (exercise.progression_type !== LOAD_PROGRESSION_TYPE) continue;

    const logsOfExercise = setLogs.filter((log) => log.exercise_id === exercise.id);
    const e1rmPoints = getE1RMTrendPoints(excludeDeloadSessions(logsOfExercise, sessions), exercise.id);

    if (detectDeloadNeeded({ e1rmPoints, recoveryLogs })) {
      deloadRecommendedFor.push(exercise.id);
    }
    if (detectPlateau({ e1rmPoints, adherenceRatio, now })) {
      plateauSuspectedFor.push(exercise.id);
    }
  }

  return { deloadRecommendedFor, plateauSuspectedFor };
}

// README §103 Athletenmodell: komponiert Körper-, Kraft-, Trainingsstand- und Tagesform-Ableitung
// zu einem einzigen `AthleteProfile`. Rein lesend/pure, `now` injiziert, nichts wird persistiert.
// Ohne Profil (`profile == null`) liefert es das leere, aber gültige Modell aus
// `emptyAthleteProfile()` zurück - nur `provenance.inputs` wird auch dann mit den tatsächlich
// vorhandenen Rohdaten-Zählern befüllt, ohne dass daraus eine Einschätzung abgeleitet wird.
export function buildAthleteProfile({
  profile = null,
  equipment = {},
  exercises = [],
  bodyMeasurements = [],
  benchmarks = [],
  setLogs = [],
  sessions = [],
  recoveryLogs = [],
  now,
}) {
  const builtAt = now.toISOString();
  const inputs = buildProvenanceInputs({ profile, bodyMeasurements, benchmarks, setLogs, recoveryLogs });
  const version = buildVersion({ builtAt, inputs, bodyMeasurements, benchmarks, setLogs });

  if (profile == null) {
    const empty = emptyAthleteProfile();
    return {
      ...empty,
      provenance: { ...empty.provenance, builtAt, inputs, version },
    };
  }

  const staticInfo = buildStatic(profile, now);
  const body = getBodyState({ profile, bodyMeasurements, benchmarks, now });
  const strength = getStrengthState({
    setLogs,
    sessions,
    benchmarks,
    exercises,
    body,
    static: { sex: staticInfo.sex, age: staticInfo.age },
    now,
  });
  const trainingStatus = getTrainingStatus({ profile, sessions, setLogs, exercises, equipment, now });
  const baseReadiness = getReadiness({ recoveryLogs, now });
  const { deloadRecommendedFor, plateauSuspectedFor } = getFlaggedExercises({
    exercises,
    setLogs,
    sessions,
    recoveryLogs,
    adherenceRatio: trainingStatus.adherence28d,
    now,
  });
  const readiness = { ...baseReadiness, deloadRecommendedFor, plateauSuspectedFor };

  const confidence = {
    body: body.massSource != null ? (body.mass7dAvgKg != null ? "HIGH" : "MEDIUM") : "LOW",
    strength: computeStrengthConfidence(strength),
    readiness: computeReadinessConfidence(readiness, recoveryLogs, now),
  };

  return {
    static: staticInfo,
    body,
    strength,
    trainingStatus,
    readiness,
    provenance: { builtAt, inputs, confidence, version },
  };
}
