// README §51 (Projektion), §52 (Konfidenz der Prognose), §92 (Beispiel: Prognose ohne ML),
// §107 (12-Wochen-Prognose und Szenario). Pure, framework-free: no Vue/Pinia imports (CLAUDE.md).
//
// Model recap (§51/§107):
//   y0      = Regressionswert heute (Wert der Trendgeraden bei h = 0)
//   b       = beobachteter Wochentrend aus der Regression, physiologisch begrenzt (§107)
//   lambda  = ln(2) / Halbwertszeit (Kraftniveau-abhängig, §107)
//   G(h)    = b_eff/lambda * (1 - e^(-lambda*h))       Zuwachs nach h Wochen (sättigend)
//   Wert(h) = y0 + G(h)
//   Band(h) = s * sqrt(1 + h/spanWeeks) + 0,5 * |G(h)|  (mit Mindestbreite, 0 bei h = 0)
//
// This intentionally does NOT reuse metrics.linearTrend's raw millisecond slope: fitTrend rescales
// time to weeks-relative-to-now first (x <= 0, x = 0 at "now") so the resulting intercept is
// directly y0 (§50: "Regressionswert heute") and the slope is already per week (§92).

import { estimatedOneRepMaxForSet, e1rmApplies, linearTrend, trendConfidence, bmi } from "./metrics.js";
import { isValidSet, chooseNextDifficultyVariation } from "./progression.js";
import { toLocalDateString } from "./date.js";
import { getRollingAverage } from "./bodyData.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

export const FORECAST_HORIZON_WEEKS = 12;
export const SCENARIO_HORIZON_WEEKS = 26;

// §107 Prior-Tabelle je Kraftniveau/Körpergewicht.
export const PRIORS = {
  untrained: { halfLifeWeeks: 16, maxE1rmRatePct: 3.0, maxRepsRate: 2.0 },
  novice: { halfLifeWeeks: 12, maxE1rmRatePct: 2.0, maxRepsRate: 2.0 },
  intermediate: { halfLifeWeeks: 8, maxE1rmRatePct: 1.0, maxRepsRate: 1.0 },
  advanced: { halfLifeWeeks: 6, maxE1rmRatePct: 0.4, maxRepsRate: 0.5 },
  bodyMass: { halfLifeWeeks: 10, maxLossKg: 1.0, maxLossPct: 1.0, maxGainKg: 0.5 },
};

const MIN_BAND_WIDTH_KG = { e1rm: 0.5, reps: 0.5, bodyMass: 0.3 };

// Controller-Ruling: unbekanntes/fehlendes Level fällt auf "novice" zurück (mittig, weder
// optimistischster noch konservativster Prior).
export function priorsForLevel(level) {
  return PRIORS[level] ?? PRIORS.novice;
}

// Controller-Ruling: none/beginner -> untrained, returning -> novice, intermediate/advanced
// unverändert, alles andere (unknown/null/...) -> novice.
export function levelFromExperience(experience) {
  switch (experience) {
    case "none":
    case "beginner":
      return "untrained";
    case "returning":
      return "novice";
    case "intermediate":
      return "intermediate";
    case "advanced":
      return "advanced";
    default:
      return "novice";
  }
}

function toMs(value) {
  return value instanceof Date ? value.getTime() : value;
}

// §50/§92/§107: Regression über die letzten `windowDays` Tage (Default 42, Körpergewicht nutzt
// 28 - vom Aufrufer per Option zu setzen). x wird auf Wochen relativ zu `now` skaliert (x <= 0, x = 0
// bei "now"), damit der Achsenabschnitt direkt y0 ("Regressionswert heute") ist und die Steigung
// bereits in kg/Woche (bzw. Wdh/Woche) vorliegt.
//
// §52: LOW-Konfidenz-Grenzen (< 4 Punkte ODER Zeitspanne < 14 Tage) werden hier bereits als
// NOT_ENOUGH_DATA ausgeschieden, bevor überhaupt eine Regression versucht wird. Punkte in der
// Zukunft (t > now) werden verworfen, nicht nur die außerhalb des Fensters - der Vertrag ist x <= 0
// (§50: "Regressionswert heute"), ein zukünftiger Messpunkt würde das verletzen.
export function fitTrend(points, now = new Date(), { windowDays = 42, minPoints = 4, minSpanDays = 14 } = {}) {
  const nowMs = toMs(now);
  const windowStart = nowMs - windowDays * DAY_MS;

  const filtered = points
    .filter((p) => p.t >= windowStart && p.t <= nowMs)
    .sort((a, b) => a.t - b.t);

  const n = filtered.length;
  const spanDays = n >= 2 ? (filtered[n - 1].t - filtered[0].t) / DAY_MS : 0;

  // Ein entarteter Zeitraum (alle Punkte auf demselben Zeitstempel, spanDays === 0) macht die
  // Regression unten unbrauchbar (Nenner 0 -> NaN) und muss auch dann als NOT_ENOUGH_DATA gelten,
  // wenn ein Aufrufer `minSpanDays: 0` übergibt.
  if (n < minPoints || spanDays < minSpanDays || spanDays === 0) {
    return {
      status: "NOT_ENOUGH_DATA",
      n,
      spanDays,
      missing: {
        points: Math.max(0, minPoints - n),
        spanDays: Math.max(0, minSpanDays - spanDays),
      },
    };
  }

  const scaled = filtered.map((p) => ({ t: (p.t - nowMs) / WEEK_MS, value: p.value }));
  const { slope, intercept } = linearTrend(scaled);

  const meanValue = scaled.reduce((sum, p) => sum + p.value, 0) / n;
  let sse = 0;
  let sst = 0;
  for (const p of scaled) {
    const predicted = intercept + slope * p.t;
    sse += (p.value - predicted) ** 2;
    sst += (p.value - meanValue) ** 2;
  }

  const residualStd = n > 2 ? Math.sqrt(sse / (n - 2)) : 0;
  const r2 = sst === 0 ? 1 : 1 - sse / sst;
  const spanWeeks = (filtered[n - 1].t - filtered[0].t) / WEEK_MS;

  return { status: "OK", n, spanWeeks, slopePerWeek: slope, y0: intercept, residualStd, r2 };
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

// §107: physiologische Obergrenze der Rate je Kind/Kraftniveau. e1RM/Wiederholungen begrenzen
// symmetrisch (§94: negative Steigungen werden gedämpft, nicht verstärkt); Körpergewicht hat
// asymmetrische Grenzen (Abnahme vs. Zunahme).
function maxRateFor({ priors, kind, y0, slopePerWeek }) {
  if (kind === "e1rm") return (priors.maxE1rmRatePct / 100) * y0;
  if (kind === "reps") return priors.maxRepsRate;
  if (kind === "bodyMass") {
    return slopePerWeek < 0
      ? Math.min(priors.maxLossKg, (priors.maxLossPct / 100) * y0)
      : priors.maxGainKg;
  }
  throw new Error(`Unbekannte Projektionsart: ${kind}`);
}

// Exponiert die begrenzte Rate + lambda separat (Controller-Ruling), damit Tests und spätere
// Tasks (Meilensteine/Szenario, §107) den tatsächlich verwendeten Wert prüfen/wiederverwenden
// können, ohne die volle Serie zu berechnen.
export function effectiveRate({ fit, priors, kind }) {
  const lambda = Math.LN2 / priors.halfLifeWeeks;
  const maxRate = maxRateFor({ priors, kind, y0: fit.y0, slopePerWeek: fit.slopePerWeek });
  const bEff = clamp(fit.slopePerWeek, -maxRate, maxRate);
  return { bEff, lambda, maxRate };
}

// §51/§107: sättigende Projektion für h = 0..horizonWeeks. fit muss status "OK" haben (leere
// Serie sonst) - der Aufrufer prüft NOT_ENOUGH_DATA vorher (§52-Anzeige "Noch N Trainingstage...").
export function projectSeries({ fit, horizonWeeks, priors, kind, ceiling = null, now = new Date() }) {
  if (fit.status !== "OK") return [];

  const nowMs = toMs(now);
  const { bEff, lambda } = effectiveRate({ fit, priors, kind });
  const minWidth = MIN_BAND_WIDTH_KG[kind];
  const { y0, residualStd: s, spanWeeks } = fit;

  const series = [];
  for (let h = 0; h <= horizonWeeks; h++) {
    const growth = (bEff / lambda) * (1 - Math.exp(-lambda * h));
    let value = y0 + growth;
    let halfWidth = h === 0 ? 0 : Math.max(minWidth, s * Math.sqrt(1 + h / spanWeeks) + 0.5 * Math.abs(growth));
    let lower = value - halfWidth;
    let upper = value + halfWidth;

    if (ceiling != null) {
      value = Math.min(value, ceiling);
      upper = Math.min(upper, ceiling);
      lower = Math.min(lower, value);
    }

    series.push({ t: nowMs + h * WEEK_MS, weeksAhead: h, value, lower, upper });
  }
  return series;
}

// §52: eine Regel, zwei Namen - delegiert bewusst an metrics.trendConfidence statt die
// LOW/MEDIUM/HIGH-Schwellen ein zweites Mal zu pflegen (Controller-Ruling).
export function projectionConfidence(n, scatterRatio) {
  return trendConfidence(n, scatterRatio);
}

// "YYYY-MM-DD" -> Ortszeit-Mitternacht dieses Datums (ms). `new Date("YYYY-MM-DD")` würde stattdessen
// UTC-Mitternacht liefern, was in jeder Zeitzone außer UTC einen falschen `t` ergibt - deshalb hier
// explizit über die (y, m, d)-Konstruktor-Form, die der lokalen Zeitzone folgt.
function localMidnight(dateStr) {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day).getTime();
}

// §37/§52: Datenreihe für die e1RM-Projektion. Filter: Technik sauber + Schmerz höchstens leicht
// (isValidSet), 3-10 Wiederholungen, RIR <= 3 (RIR unbekannt zählt NICHT als nah am Muskelversagen
// und wird ausgeschlossen - Controller-Ruling), externe Last > 0. Gesamtlast über
// metrics.estimatedOneRepMaxForSet (load_each_kg × 2 nur bei external_each_hand; §41: leer für
// bodyweight_plus_load/bodyweight). Mehrere geeignete Sätze desselben Kalendertags zählen als ein Datenpunkt (bester
// e1RM gewinnt, §52).
export function getReliableE1rmSeries(setLogs, exercise) {
  const perDay = new Map();
  if (!e1rmApplies(exercise)) return [];

  for (const log of setLogs) {
    if (log.exercise_id !== exercise.id) continue;
    if (!isValidSet({ technique: log.technique_score, pain: log.pain_score })) continue;
    if (log.reps < 3 || log.reps > 10) continue;
    if (log.rir == null || log.rir > 3) continue;
    const value = estimatedOneRepMaxForSet(log, exercise).totalKg;
    if (value == null) continue;
    const dateStr = toLocalDateString(new Date(log.timestamp));

    const existing = perDay.get(dateStr);
    if (!existing || value > existing.value) {
      perDay.set(dateStr, { t: localMidnight(dateStr), value });
    }
  }

  return [...perDay.values()].sort((a, b) => a.t - b.t);
}

// Controller-Ruling: "up" kreuzt bei value/upper/lower >= target (center/earliest/latest), "down"
// bei value/lower/upper <= target. weeksAhead 0 zählt mit (Ziel schon heute erreicht -> 0). Ein
// Bein, das innerhalb der Serie nicht kreuzt, bleibt null.
export function weeksUntil(series, target, direction) {
  const hits = (point) => {
    if (direction === "up") {
      return {
        center: point.value >= target,
        earliest: point.upper >= target,
        latest: point.lower >= target,
      };
    }
    return {
      center: point.value <= target,
      earliest: point.lower <= target,
      latest: point.upper <= target,
    };
  };

  let center = null;
  let earliest = null;
  let latest = null;

  for (const point of series) {
    const hit = hits(point);
    if (center === null && hit.center) center = point.weeksAhead;
    if (earliest === null && hit.earliest) earliest = point.weeksAhead;
    if (latest === null && hit.latest) latest = point.weeksAhead;
  }

  return { center, earliest, latest };
}

// §31/§63: Datenreihe für die Wiederholungsprognose der Körpergewichtsleiter. Kein Rep/RIR-Filter
// über isValidSet hinaus - Wiederholungsserien sind Maximalversuche, jede gültige (Technik sauber,
// Schmerz höchstens leicht) Wiederholungszahl zählt. Nur Sätze DERSELBEN Variante zählen: ein
// Variantenwechsel erzeugt laut §31 eine neue Messserie, Sätze anderer Varianten werden hier
// stillschweigend ignoriert (nicht etwa umgerechnet). Mehrere Sätze desselben Kalendertags zählen
// als ein Datenpunkt (bester - höchster - Wiederholungswert gewinnt, analog §52 bei e1RM).
export function getRepsSeries(setLogs, exercise, variationId) {
  const perDay = new Map();

  for (const log of setLogs) {
    if (log.exercise_id !== exercise.id) continue;
    if (log.variation_id !== variationId) continue;
    if (!isValidSet({ technique: log.technique_score, pain: log.pain_score })) continue;

    const dateStr = toLocalDateString(new Date(log.timestamp));
    const existing = perDay.get(dateStr);
    if (!existing || log.reps > existing.value) {
      perDay.set(dateStr, { t: localMidnight(dateStr), value: log.reps });
    }
  }

  return [...perDay.values()].sort((a, b) => a.t - b.t);
}

// §70/§107: Datenreihe für die Körpergewichtsprognose - je Messtag der 7-Tage-Mittelwert (nicht
// der Rohwert), um Tagesschwankungen nicht überzuinterpretieren. Eine Messung ohne body_mass_kg
// (z. B. reine Umfangsmessung) liefert keinen Punkt.
export function getBodyMassSeries(measurements, windowDays = 7) {
  return measurements
    .filter((m) => m.body_mass_kg != null)
    .map((m) => ({ t: localMidnight(m.date), value: getRollingAverage(measurements, m.date, windowDays) }))
    .sort((a, b) => a.t - b.t);
}

// §107: gemeinsamer Prognose-Baustein für eine einzelne Übung. `kind` wird aus dem
// progression_type der Übung abgeleitet (bodyweight_ladder -> Wiederholungen, sonst e1RM). Für
// Körpergewichtsübungen (kind "reps") wird zusätzlich angezeigt, wann voraussichtlich die obere
// Wiederholungsgrenze der aktuellen Variante erreicht wird ("nächste Variante", §63) - auf der
// obersten Sprosse der Leiter entfällt diese Angabe (§63).
export function forecastExercise({
  setLogs,
  exercise,
  currentVariationId,
  level,
  ceiling = null,
  now = new Date(),
  horizonWeeks = FORECAST_HORIZON_WEEKS,
}) {
  const kind = exercise.progression_type === "bodyweight_ladder" ? "reps" : "e1rm";

  // §41: Übungen ohne kg-e1RM (bodyweight_plus_load/bodyweight mit Lastprogression, z. B. Hip Thrust
  // mit Zusatzgewicht) bekommen keine e1RM-Prognose - sonst würde die ZUSATZlast als "Maximum"
  // hochgerechnet (Final-Review I3).
  if (kind === "e1rm" && !e1rmApplies(exercise)) {
    return { exerciseId: exercise.id, kind, status: "NOT_APPLICABLE", fit: null, confidence: "LOW", history: [], series: [] };
  }

  const history =
    kind === "e1rm" ? getReliableE1rmSeries(setLogs, exercise) : getRepsSeries(setLogs, exercise, currentVariationId);

  // §107 Deckel (nächste Kraftstufe × 1,15) ist ein kg-Wert - er gilt nur für die e1RM-Prognose, nie
  // für eine Wiederholungsprognose (Final-Review M7). Wird am Ergebnis mitgeführt, damit Szenario und
  // Zielbewertung denselben Deckel auf ihre 26-Wochen-Serien anwenden.
  const effectiveCeiling = kind === "e1rm" ? ceiling : null;
  const priors = priorsForLevel(level);
  const fit = fitTrend(history, now);
  const status = fit.status;

  const result = {
    exerciseId: exercise.id,
    kind,
    status,
    fit,
    confidence: status === "OK" ? projectionConfidence(fit.n, fit.residualStd / Math.abs(fit.y0)) : "LOW",
    history,
    ceiling: effectiveCeiling,
    // `horizonWeeks` ist optional (Default FORECAST_HORIZON_WEEKS=12, unverändertes Verhalten für
    // bestehende Aufrufer) - goals.js braucht für relative_strength-Ziele eine 26-Wochen-Serie, um sie
    // mit forecastBodyMass({ horizonWeeks: 26 }) über forecastRelativeStrength zu kombinieren.
    series: status === "OK" ? projectSeries({ fit, horizonWeeks, priors, kind, ceiling: effectiveCeiling, now }) : [],
  };
  if (status !== "OK") result.missing = fit.missing;

  if (kind === "reps") {
    const next = chooseNextDifficultyVariation(exercise, currentVariationId);
    const atTopRung = next == null;
    const targetReps = exercise.rep_range_volume[1];

    let weeks = null;
    if (status === "OK" && !atTopRung) {
      const series26 = projectSeries({ fit, horizonWeeks: SCENARIO_HORIZON_WEEKS, priors, kind, ceiling: effectiveCeiling, now });
      weeks = weeksUntil(series26, targetReps, "up");
    }

    result.nextVariation = { variationId: next?.id ?? null, targetReps, weeks, atTopRung };
  }

  return result;
}

// §70/§107: Prognose des Körpergewichts, plus daraus abgeleiteter BMI-Verlauf (nicht separat
// gefittet - bmi() ist in weightKg streng monoton, daher bleibt die Ordnung lower <= value <= upper
// beim Abbilden erhalten). Ohne heightCm kann kein BMI berechnet werden -> bmiSeries null.
export function forecastBodyMass({ measurements, heightCm, now = new Date(), horizonWeeks = FORECAST_HORIZON_WEEKS }) {
  const history = getBodyMassSeries(measurements);
  const fit = fitTrend(history, now, { windowDays: 28, minPoints: 4, minSpanDays: 14 });
  const status = fit.status;

  const series =
    status === "OK" ? projectSeries({ fit, horizonWeeks, priors: PRIORS.bodyMass, kind: "bodyMass", now }) : [];

  const result = {
    status,
    fit,
    confidence: status === "OK" ? projectionConfidence(fit.n, fit.residualStd / Math.abs(fit.y0)) : "LOW",
    history,
    series,
    bmiSeries: heightCm == null ? null : series.map((p) => ({ ...p, value: bmi(p.value, heightCm), lower: bmi(p.lower, heightCm), upper: bmi(p.upper, heightCm) })),
  };
  if (status !== "OK") result.missing = fit.missing;

  return result;
}

// §39: relative Kraft = e1RM ÷ Körpergewicht, je Woche der e1RM-Prognose gepaart mit der
// Körpergewichtsprognose derselben Woche (weeksAhead). Nur für Lastübungen (kind "e1rm") mit
// erfolgreicher e1RM-Prognose sinnvoll. Kreuzgrenzen: die optimistische Grenze teilt den besten
// e1RM-Fall durch den ungünstigsten (höchsten) Körpergewichtsfall und umgekehrt (§107 Bandlogik).
// Ohne Körpergewichtsprognose (kein Profil, keine Messungen, NOT_ENOUGH_DATA) wird stattdessen
// durch die konstante aktuelle Körpermasse geteilt - null/0 liefert keine sinnvolle Prognose (leere
// Serie statt Division durch 0).
export function forecastRelativeStrength({ exerciseForecast, bodyMassForecast, currentBodyMassKg }) {
  if (exerciseForecast?.kind !== "e1rm" || exerciseForecast?.status !== "OK") return [];

  if (bodyMassForecast?.status === "OK") {
    const byWeek = new Map(bodyMassForecast.series.map((p) => [p.weeksAhead, p]));
    const result = [];
    for (const e of exerciseForecast.series) {
      const bm = byWeek.get(e.weeksAhead);
      if (!bm) continue;
      result.push({
        t: e.t,
        weeksAhead: e.weeksAhead,
        value: e.value / bm.value,
        lower: e.lower / bm.upper,
        upper: e.upper / bm.lower,
      });
    }
    return result;
  }

  if (!(currentBodyMassKg > 0)) return [];

  return exerciseForecast.series.map((e) => ({
    t: e.t,
    weeksAhead: e.weeksAhead,
    value: e.value / currentBodyMassKg,
    lower: e.lower / currentBodyMassKg,
    upper: e.upper / currentBodyMassKg,
  }));
}
