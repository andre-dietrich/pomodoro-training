import { test } from "node:test";
import assert from "node:assert/strict";
import { formatDate, formatKg, formatDelta, formatPercent } from "./format.js";

const SEP_23_2026 = new Date(2026, 8, 23); // Mittwoch, 23. September 2026

test("formatDate: style 'short' - de nutzt dd.MM., en Monat+Tag", () => {
  assert.equal(formatDate(SEP_23_2026, "de", { style: "short" }), "23.09.");
  assert.equal(formatDate(SEP_23_2026, "en", { style: "short" }), "Sep 23");
});

test("formatDate: style 'medium' (Default) - de 'Tag. Monat', en 'Monat Tag'", () => {
  assert.equal(formatDate(SEP_23_2026, "de"), "23. Sep");
  assert.equal(formatDate(SEP_23_2026, "en"), "Sep 23");
});

test("formatDate: style 'weekday' - voller Wochentagsname vorangestellt", () => {
  assert.equal(formatDate(SEP_23_2026, "de", { style: "weekday" }), "Mittwoch, 23. Sep");
  assert.equal(formatDate(SEP_23_2026, "en", { style: "weekday" }), "Wednesday, Sep 23");
});

test("formatDate: Monatsabkürzung ohne Intl's Punkt (z.B. 'Sept.' -> 'Sep')", () => {
  const dec = new Date(2026, 11, 1);
  assert.equal(formatDate(dec, "de"), "1. Dez");
});

test("formatKg: eine Dezimalstelle, Komma im Deutschen", () => {
  assert.equal(formatKg(20.5, "de"), "20,5 kg");
});

test("formatKg: eine Dezimalstelle, Punkt im Englischen", () => {
  assert.equal(formatKg(20.5, "en"), "20.5 kg");
});

test("formatKg: ganze Zahlen ohne Nachkommastellen", () => {
  assert.equal(formatKg(20, "de"), "20 kg");
  assert.equal(formatKg(20, "en"), "20 kg");
});

test("formatKg: benutzerdefinierte Dezimalstellen", () => {
  assert.equal(formatKg(20.567, "de", { decimals: 2 }), "20,57 kg");
});

test("formatDelta: positiver Wert erhält ein Plus", () => {
  assert.equal(formatDelta(0.4, "de", "kg"), "+0,4 kg");
});

test("formatDelta: negativer Wert nutzt U+2212 (Minuszeichen), kein Bindestrich", () => {
  const result = formatDelta(-0.3, "de", "kg");
  assert.equal(result, "−0,3 kg");
  assert.ok(result.startsWith("−"));
  assert.ok(!result.startsWith("-"));
});

test("formatDelta: Null wird als ±0 ohne Dezimalstellen dargestellt", () => {
  assert.equal(formatDelta(0, "de"), "±0");
  assert.equal(formatDelta(0, "de", "kg"), "±0 kg");
});

test("formatDelta: ohne Einheit", () => {
  assert.equal(formatDelta(2, "en"), "+2.0");
});

// Review fix round 1 #5a: eine Raten-Einheit wie "/Wo" ist Teil der Zahl, kein eigenständiges Wort
// - kein Leerzeichen davor, im Unterschied zu einer echten Einheit wie "kg" oder "kg/Wo".
test("formatDelta: eine mit '/' beginnende Einheit wird ohne Leerzeichen angehängt", () => {
  assert.equal(formatDelta(-0.3, "de", "/Wo"), "−0,3/Wo");
  assert.equal(formatDelta(0, "de", "/Wo"), "±0/Wo");
});

test("formatDelta: eine normale Einheit behält das Leerzeichen, auch mit '/' darin", () => {
  assert.equal(formatDelta(-0.3, "de", "kg/Wo"), "−0,3 kg/Wo");
});

test("formatPercent: rundet auf ganze Prozent, de mit geschütztem Leerzeichen vor %", () => {
  assert.equal(formatPercent(0.4256, "de"), "43 %");
});

test("formatPercent: englisch ohne Leerzeichen vor %", () => {
  assert.equal(formatPercent(0.42, "en"), "42%");
});

test("formatRatePerWeek: locale-abhängiges Wochensuffix und Dezimaltrennzeichen", async () => {
  const { formatRatePerWeek } = await import("./format.js");
  assert.equal(formatRatePerWeek(0.4, "de"), "+0,4 kg/Wo");
  assert.equal(formatRatePerWeek(-0.35, "en", "kg", { decimals: 2 }), "−0.35 kg/wk");
  assert.equal(formatRatePerWeek(-1, "de", ""), "−1,0/Wo");
  assert.equal(formatRatePerWeek(0, "en"), "±0 kg/wk");
});
