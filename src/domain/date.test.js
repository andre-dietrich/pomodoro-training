import { test } from "node:test";
import assert from "node:assert/strict";
import { toLocalDateString, startOfWeek } from "./date.js";

test("toLocalDateString: formatiert das lokale Kalenderdatum, unabhängig von der UTC-Verschiebung", () => {
  // Lokale Mitternacht -- toISOString().slice(0,10) würde hier je nach Zeitzone
  // auf den Vortag verschieben (z.B. UTC+2: 00:00 lokal = 22:00 UTC Vortag).
  const localMidnight = new Date(2026, 7, 24, 0, 0, 0); // 24. August 2026, lokal
  assert.equal(toLocalDateString(localMidnight), "2026-08-24");
});

test("toLocalDateString: füllt Monat und Tag zweistellig auf", () => {
  const date = new Date(2026, 0, 5, 23, 59); // 5. Januar 2026
  assert.equal(toLocalDateString(date), "2026-01-05");
});

test("startOfWeek: liefert den Montag der Woche, wenn das Datum ein Mittwoch ist", () => {
  const wednesday = new Date(2026, 7, 26); // 26. August 2026 ist ein Mittwoch
  assert.equal(toLocalDateString(startOfWeek(wednesday)), "2026-08-24");
});

test("startOfWeek: ein Sonntag gehört noch zur Woche, die am Montag davor beginnt", () => {
  const sunday = new Date(2026, 7, 30); // 30. August 2026 ist ein Sonntag
  assert.equal(toLocalDateString(startOfWeek(sunday)), "2026-08-24");
});

test("startOfWeek: ein Montag ist bereits der Wochenstart", () => {
  const monday = new Date(2026, 7, 24);
  assert.equal(toLocalDateString(startOfWeek(monday)), "2026-08-24");
});
