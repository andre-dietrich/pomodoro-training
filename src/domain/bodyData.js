const DAY_MS = 24 * 60 * 60 * 1000;

export function getRollingAverage(measurements, date, windowDays) {
  const end = new Date(date).getTime();
  const start = end - (windowDays - 1) * DAY_MS;

  const inWindow = measurements.filter((m) => {
    const t = new Date(m.date).getTime();
    return t >= start && t <= end && m.body_mass_kg != null;
  });

  if (inWindow.length === 0) return null;

  const sum = inWindow.reduce((acc, m) => acc + m.body_mass_kg, 0);
  return sum / inWindow.length;
}

export function getBodyMeasurementTrendPoints(measurements, field, windowDays) {
  return measurements
    .filter((m) => m[field] != null)
    .map((m) => ({
      t: new Date(m.date).getTime(),
      value: m[field],
      rollingAverage: field === "body_mass_kg" ? getRollingAverage(measurements, m.date, windowDays) : null,
    }))
    .sort((a, b) => a.t - b.t);
}
