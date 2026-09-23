// README §37 (Epley): e1RM = W × (1 + R/30), W = bewegte externe Last.
export function estimatedOneRepMax(externalLoadKg, reps) {
  return externalLoadKg * (1 + reps / 30);
}

// README §37/§41: nur diese load_mode-Werte tragen eine externe Last, aus der ein kg-e1RM abgeleitet
// werden darf. bodyweight_plus_load (Klimmzug/Liegestütz/Hip Thrust mit Zusatzgewicht, §40/§41) und
// bodyweight erhalten KEIN kg-e1RM, auch wenn ein setLog dort ein load_each_kg trägt.
export const KG_LOAD_MODES = ["external_each_hand", "external_total"];

export function e1rmApplies(exercise) {
  return KG_LOAD_MODES.includes(exercise?.load_mode);
}

// EINE e1RM-Basis für Athletenmodell, Prognose, Verlauf und Training (Final-Review I3).
// Controller-Ruling: `load_each_kg` ist immer die eingegebene Einheitslast (je Hantel bei
// external_each_hand, die eine Hantel bei external_total); die Gesamtlast (§37 "2 × 20 kg = 40 kg")
// verdoppelt NUR bei external_each_hand. `total_external_load_kg` wird nie gelesen.
// Returns { eachKg, totalKg, applicable } - eachKg/totalKg null, wenn §41 kein e1RM erlaubt oder der
// Satz keine externe Last > 0 bzw. keine Wiederholungszahl hat.
export function estimatedOneRepMaxForSet(set, exercise) {
  const applicable = e1rmApplies(exercise);
  const load = set?.load_each_kg;
  if (!applicable || !(load > 0) || set.reps == null) return { eachKg: null, totalKg: null, applicable };
  const eachKg = estimatedOneRepMax(load, set.reps);
  return { eachKg, totalKg: eachKg * e1rmTotalFactor(exercise), applicable };
}

// Einheitslast -> Gesamtlast (§37): 2 Hanteln bei external_each_hand, sonst 1.
export function e1rmTotalFactor(exercise) {
  return exercise?.load_mode === "external_each_hand" ? 2 : 1;
}

// README §38: RIR sollte nicht standardmäßig mathematisch in eine exakte Wiederholungszahl
// umgerechnet werden - eine optionale, experimentelle RIR-korrigierte Schätzung darf intern
// existieren, muss aber klar als unsicherer Zusatzwert behandelt werden. Diese Funktion ist genau
// das: nur für rir <= 3 (näher am Muskelversagen, die reps+RIR-Näherung ist dort am verlässlichsten)
// wird RIR wie zusätzliche "virtuelle" Wiederholungen behandelt; sonst fällt sie auf das reguläre,
// nicht RIR-adjustierte e1RM (§37) zurück.
export function estimatedOneRepMaxRirAdjusted(externalLoadKg, reps, rir) {
  if (rir <= 3) {
    return externalLoadKg * (1 + (reps + rir) / 30);
  }
  return estimatedOneRepMax(externalLoadKg, reps);
}

export function relativeStrength(e1rm, bodyMassKg) {
  return e1rm / bodyMassKg;
}

export function volumeLoad(loadKg, reps) {
  return loadKg * reps;
}

export function bmi(weightKg, heightCm) {
  const heightM = heightCm / 100;
  return weightKg / (heightM * heightM);
}

export function linearTrend(points) {
  const n = points.length;
  const meanT = points.reduce((sum, p) => sum + p.t, 0) / n;
  const meanValue = points.reduce((sum, p) => sum + p.value, 0) / n;

  let numerator = 0;
  let denominator = 0;
  for (const { t, value } of points) {
    numerator += (t - meanT) * (value - meanValue);
    denominator += (t - meanT) * (t - meanT);
  }

  const slope = numerator / denominator;
  const intercept = meanValue - slope * meanT;
  return { slope, intercept };
}

// Ohne scatterRatio: bisheriges Verhalten, nur nach Punktanzahl (§52). Mit scatterRatio (z. B.
// Streuung/Median der zugrunde liegenden Werte): zu wenige Punkte bleiben immer LOW, viele Punkte
// mit geringer Streuung werden HIGH, alles andere MEDIUM.
export function trendConfidence(pointCount, scatterRatio = null) {
  if (scatterRatio === null) {
    if (pointCount >= 8) return "HIGH";
    if (pointCount >= 4) return "MEDIUM";
    return "LOW";
  }

  if (pointCount < 4) return "LOW";
  if (pointCount >= 8 && scatterRatio <= 0.04) return "HIGH";
  return "MEDIUM";
}
