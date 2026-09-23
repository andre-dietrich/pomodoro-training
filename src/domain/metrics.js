export function estimatedOneRepMax(externalLoadKg, reps) {
  return externalLoadKg * (1 + reps / 30);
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
