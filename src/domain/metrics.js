export function estimatedOneRepMax(externalLoadKg, reps) {
  return externalLoadKg * (1 + reps / 30);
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

export function trendConfidence(pointCount) {
  if (pointCount >= 8) return "HIGH";
  if (pointCount >= 4) return "MEDIUM";
  return "LOW";
}
