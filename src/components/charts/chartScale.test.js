import { test } from "node:test";
import assert from "node:assert/strict";
import { buildScale, toPath, toBandPath, nearestPoint, niceTicks } from "./chartScale.js";

const P = { top: 10, right: 10, bottom: 10, left: 10 };

test("buildScale: y-Bereich schließt lower/upper/goal aus extraValues ein", () => {
  const points = [
    { t: 0, value: 10 },
    { t: 100, value: 12 },
  ];
  const scale = buildScale({ points, extraValues: [5, 20], width: 200, height: 100, padding: P });
  assert.ok(scale.yMin <= 5, `yMin (${scale.yMin}) sollte <= 5 sein`);
  assert.ok(scale.yMax >= 20, `yMax (${scale.yMax}) sollte >= 20 sein`);
});

test("buildScale: yZero erzwingt 0 als Minimum für nicht-negative Daten", () => {
  const points = [
    { t: 0, value: 5 },
    { t: 100, value: 9 },
  ];
  const scale = buildScale({ points, width: 200, height: 100, padding: P, yZero: true });
  assert.equal(scale.yMin, 0);
});

test("buildScale: ohne yZero wird um die Datenspanne gepolstert, nicht auf 0 gezwungen", () => {
  const points = [
    { t: 0, value: 78 },
    { t: 100, value: 82 },
  ];
  const scale = buildScale({ points, width: 200, height: 100, padding: P });
  assert.ok(scale.yMin > 0, "yMin sollte weit über 0 liegen (kein Nulllinien-Zwang)");
  assert.ok(scale.yMin < 78, "yMin sollte trotzdem unter dem kleinsten Wert gepolstert sein");
});

// Review fix round 1 #1: eine reine 5%-der-Spanne-Polsterung würde bei dieser realistischen
// e1RM-Serie (78-82kg, Spanne 4) auf 73,9-... nein: auf einen nur ~4,4 breiten statt ~12,2 breiten
// Bereich kommen - der Trend würde optisch ~3x steiler wirken, als er ist (§53/§94: "kleine
// Änderungen nicht überzeichnen"). Diese Formel muss exakt der alten LineChart-Formel entsprechen:
// max(Spanne × 0,125, |Max| × 0,05).
test("buildScale: Polsterung entspricht der alten LineChart-Formel (max(Spanne×0,125, |Max|×0,05))", () => {
  const points = [
    { t: 0, value: 78 },
    { t: 100, value: 82 },
  ];
  const scale = buildScale({ points, width: 200, height: 100, padding: P });
  // max(4 * 0.125, 82 * 0.05) = max(0.5, 4.1) = 4.1 -> [73.9, 86.1]
  assert.ok(Math.abs(scale.yMin - 73.9) < 0.05, `yMin sollte ~73.9 sein, war ${scale.yMin}`);
  assert.ok(Math.abs(scale.yMax - 86.1) < 0.05, `yMax sollte ~86.1 sein, war ${scale.yMax}`);
});

test("buildScale: xDomain überschreibt den aus den Punkten abgeleiteten Zeitbereich", () => {
  const points = [{ t: 50, value: 1 }];
  const scale = buildScale({ points, width: 200, height: 100, padding: P, xDomain: [0, 1000] });
  assert.equal(scale.xMin, 0);
  assert.equal(scale.xMax, 1000);
});

test("buildScale: x()/y() bilden Randpunkte auf die inneren Ränder ab", () => {
  const points = [
    { t: 0, value: 0 },
    { t: 100, value: 100 },
  ];
  const scale = buildScale({ points, width: 220, height: 120, padding: P, yZero: true });
  assert.equal(scale.x(0), P.left);
  assert.equal(scale.x(100), 220 - P.right);
  // y ist invertiert (0 unten): der größte Wert liegt oben (kleines y).
  assert.ok(scale.y(100) < scale.y(0));
});

test("toPath: leere Serie ergibt einen leeren Pfad", () => {
  const scale = buildScale({ points: [], width: 100, height: 50, padding: P });
  assert.equal(toPath([], scale), "");
});

test("toPath: erzeugt einen M/L-Pfad mit einem Befehl je Punkt", () => {
  const points = [
    { t: 0, value: 1 },
    { t: 1, value: 2 },
    { t: 2, value: 3 },
  ];
  const scale = buildScale({ points, width: 100, height: 50, padding: P });
  const path = toPath(points, scale);
  assert.match(path, /^M /);
  assert.equal(path.split(" L ").length, 3); // 1 M + 2 L
});

test("toBandPath: unter 2 Punkten ist der Pfad leer", () => {
  const scale = buildScale({ points: [{ t: 0, value: 1 }], width: 100, height: 50, padding: P });
  assert.equal(toBandPath([{ t: 0, lower: 0, upper: 1 }], scale), "");
  assert.equal(toBandPath([], scale), "");
});

test("toBandPath: schließt mit Z und hat 2n+1 Befehle (n Punkte)", () => {
  const series = [
    { t: 0, lower: 8, upper: 10 },
    { t: 1, lower: 7, upper: 11 },
    { t: 2, lower: 6, upper: 12 },
  ];
  const scale = buildScale({
    points: series.map((p) => ({ t: p.t, value: p.upper })),
    extraValues: series.flatMap((p) => [p.lower, p.upper]),
    width: 100,
    height: 50,
    padding: P,
  });
  const path = toBandPath(series, scale);
  assert.match(path, /Z$/);
  const commands = path.match(/[ML]\s|Z$/g);
  // "M " zählt als ein Befehl, jedes "L " ebenso, plus das abschließende "Z".
  const commandCount = (path.match(/M |L /g) ?? []).length + 1; // +1 für das Z
  assert.equal(commandCount, 2 * series.length + 1);
});

test("nearestPoint: wählt allein nach x-Distanz, unabhängig vom y-Wert", () => {
  const points = [
    { t: 0, value: 1000 },
    { t: 10, value: -1000 },
    { t: 20, value: 0 },
  ];
  const scale = buildScale({ points, width: 200, height: 100, padding: P });
  const nearest = nearestPoint(points, scale.x(9), scale);
  assert.equal(nearest.t, 10);
});

test("nearestPoint: leere Punktliste ergibt null", () => {
  const scale = buildScale({ points: [], width: 100, height: 50, padding: P });
  assert.equal(nearestPoint([], 50, scale), null);
});

test("niceTicks: liefert 1/2/5-Schrittwerte innerhalb von [min, max]", () => {
  const ticks = niceTicks(0, 23, 4);
  assert.ok(ticks.length >= 2);
  for (const tick of ticks) {
    assert.ok(tick >= 0 && tick <= 23, `Tick ${tick} liegt außerhalb von [0, 23]`);
  }
  // Aufeinanderfolgende Ticks haben denselben Abstand, und der Abstand ist eine 1/2/5-Zehnerpotenz.
  const step = ticks[1] - ticks[0];
  const exponent = Math.floor(Math.log10(step));
  const fraction = Math.round((step / 10 ** exponent) * 1e6) / 1e6;
  assert.ok([1, 2, 5, 10].includes(fraction), `Schrittweite ${step} ist keine nice number`);
});

test("niceTicks: min === max liefert genau diesen einen Wert", () => {
  assert.deepEqual(niceTicks(5, 5), [5]);
});
