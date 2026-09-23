import { getRollingAverage } from "../bodyData.js";
import { bmi, linearTrend } from "../metrics.js";
import { toLocalDateString } from "../date.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const TREND_WINDOW_DAYS = 28;
const TREND_MIN_POINTS = 4;
const ROLLING_AVERAGE_WINDOW_DAYS = 7; // §70

// Ganze Kalendertage zwischen zwei "YYYY-MM-DD"-Daten (0, wenn identisch). Beide Strings werden
// als UTC-Mitternacht geparst (wie überall sonst in src/domain/*, z.B. bodyData.js), daher keine
// DST-Verschiebung.
function daysBetween(fromDateStr, toDateStr) {
  return Math.round((new Date(toDateStr).getTime() - new Date(fromDateStr).getTime()) / DAY_MS);
}

function latestByDate(records) {
  return [...records].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))[0] ?? null;
}

// README §103 (Athletenmodell - Abschnitt zum Zeitpunkt dieses Tasks noch nicht geschrieben,
// siehe SDD-Plan Task 9): Quelle für das aktuelle Körpergewicht mit fester Priorität - eine
// explizite Messung (§35.5) schlägt einen Benchmark-Eintrag (§35.6, `body_mass_kg` dort optional),
// der wiederum den einmaligen Profilwert aus dem Onboarding schlägt (§12 Baseline Körperdaten).
function resolveMass({ profile, bodyMeasurements, benchmarks, now }) {
  const latestMeasurement = latestByDate(bodyMeasurements.filter((m) => m.body_mass_kg != null));
  if (latestMeasurement) {
    return { massKg: latestMeasurement.body_mass_kg, massSource: "measurement", massAsOf: latestMeasurement.date };
  }

  const latestBenchmark = latestByDate(benchmarks.filter((b) => b.body_mass_kg != null));
  if (latestBenchmark) {
    return { massKg: latestBenchmark.body_mass_kg, massSource: "benchmark", massAsOf: latestBenchmark.date };
  }

  if (profile?.body_mass_kg != null) {
    // Das Profil trägt kein eigenes Datum für body_mass_kg (nur Messungen/Benchmarks haben eines) -
    // ohne bessere Information gilt der einmalige Onboarding-Wert als "heute" erhoben (Stale-Tage 0).
    return { massKg: profile.body_mass_kg, massSource: "profile", massAsOf: toLocalDateString(now) };
  }

  return { massKg: null, massSource: null, massAsOf: null };
}

// README §103 + §70 (Gewichtsmessung) + §50 (Trendberechnung): abgeleiteter Körperzustand für das
// Athletenmodell. Rein lesend/pure - keine Persistenz, `now` wird injiziert (kein `new Date()` intern).
export function getBodyState({ profile, bodyMeasurements, benchmarks, now }) {
  const { massKg, massSource, massAsOf } = resolveMass({ profile, bodyMeasurements, benchmarks, now });
  const todayStr = toLocalDateString(now);
  const massStaleDays = massAsOf != null ? daysBetween(massAsOf, todayStr) : null;

  // Messungsdaten sind reine "YYYY-MM-DD"-Strings (UTC-Mitternacht geparst) - das Fenster muss also
  // an der lokalen Kalendertagesgrenze von `now` enden, nicht an der Uhrzeit von `now` selbst.
  // Sonst fällt z.B. für Europe/Berlin um 00:30 Uhr die heutige Messung aus dem Fenster, weil ihr
  // UTC-Mitternacht-Zeitstempel noch vor dem (UTC-späteren) `now` desselben lokalen Tages liegt.
  const todayMs = new Date(todayStr).getTime();

  const mass7dAvgKg = getRollingAverage(bodyMeasurements, todayStr, ROLLING_AVERAGE_WINDOW_DAYS);

  const heightCm = profile?.height_cm ?? null;
  const bodyMassIndex = massKg != null && heightCm != null ? bmi(massKg, heightCm) : null;

  // §50: mindestens 4 geeignete Messpunkte innerhalb der letzten 28 Tage, sonst kein Trend.
  const windowStart = todayMs - TREND_WINDOW_DAYS * DAY_MS;
  const points = bodyMeasurements
    .filter((m) => m.body_mass_kg != null)
    .map((m) => ({ t: new Date(m.date).getTime(), value: m.body_mass_kg }))
    .filter((p) => p.t >= windowStart && p.t <= todayMs)
    .sort((a, b) => a.t - b.t);

  // linearTrend liefert die Steigung pro Millisekunde - für die Anzeige in kg/Woche umrechnen.
  const trendKgPerWeek = points.length >= TREND_MIN_POINTS ? linearTrend(points).slope * 7 * DAY_MS : null;

  return { massKg, massSource, massAsOf, massStaleDays, mass7dAvgKg, bmi: bodyMassIndex, trendKgPerWeek };
}
