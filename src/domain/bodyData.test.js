import { test } from "node:test";
import assert from "node:assert/strict";
import { getRollingAverage, getBodyMeasurementTrendPoints } from "./bodyData.js";

function m(date, body_mass_kg) {
  return { date, body_mass_kg };
}

test("getRollingAverage: 7-Tage-Mittelwert für ein Datum berücksichtigt nur Messungen im Fenster davor (§70)", () => {
  const measurements = [
    m("2026-08-01", 82.0),
    m("2026-08-03", 81.6),
    m("2026-08-05", 81.4),
    m("2026-08-20", 79.0), // außerhalb des 7-Tage-Fensters für 2026-08-05
  ];
  const avg = getRollingAverage(measurements, "2026-08-05", 7);
  assert.ok(Math.abs(avg - (82.0 + 81.6 + 81.4) / 3) < 0.001);
});

test("getRollingAverage: liefert null, wenn keine Messung im Fenster liegt", () => {
  const measurements = [m("2026-01-01", 80)];
  assert.equal(getRollingAverage(measurements, "2026-08-05", 7), null);
});

test("getBodyMeasurementTrendPoints: liefert Rohwert- und Gleitschnitt-Punkte sortiert nach Datum", () => {
  const measurements = [m("2026-08-03", 81.6), m("2026-08-01", 82.0), m("2026-08-05", 81.4)];
  const points = getBodyMeasurementTrendPoints(measurements, "body_mass_kg", 7);
  assert.equal(points.length, 3);
  assert.ok(points[0].t < points[1].t && points[1].t < points[2].t);
  assert.equal(points[0].value, 82.0);
  // Gleitschnitt am dritten Punkt = Mittel aller drei (alle innerhalb 7 Tage)
  assert.ok(Math.abs(points[2].rollingAverage - (82.0 + 81.6 + 81.4) / 3) < 0.001);
});

test("getBodyMeasurementTrendPoints: überspringt Messungen ohne den angefragten Wert (z.B. fehlendes Körperfett)", () => {
  const measurements = [
    { date: "2026-08-01", body_mass_kg: 82, body_fat_percent: 18 },
    { date: "2026-08-03", body_mass_kg: 81.6 }, // kein Körperfett erfasst
  ];
  const points = getBodyMeasurementTrendPoints(measurements, "body_fat_percent", 7);
  assert.equal(points.length, 1);
  assert.equal(points[0].value, 18);
});
