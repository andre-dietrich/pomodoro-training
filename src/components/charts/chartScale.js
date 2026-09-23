// Reine Skalierungs-Hilfsfunktionen für die handgebauten SVG-Charts (`LineChart`, `BarChart`,
// `ForecastChart`) - kein Vue/Pinia-Import, kein Dep (Design §3.5 "Charts (kein Dep)"). Liegt
// bewusst unter `components/charts/` statt `domain/`: das ist reine Layout-/Darstellungsmathematik,
// keine Trainingslogik, daher kein `§N`-Zitat nötig (CLAUDE.md-Regel gilt für `src/domain/*.js`).
//
// README §53/§94: ein komprimierter y-Bereich kann ein Plateau optisch verstecken - deshalb hier
// zwei Modi: eine gepolsterte Spanne um die tatsächlichen Werte (Default, für relative Größen wie
// e1RM) und `yZero`, das für Absolutwerte (Wiederholungen, Sätze) die 0-Linie erzwingt, statt den
// Bereich auf die Datenspanne zu komprimieren.

const DEFAULT_PADDING = { top: 0, right: 0, bottom: 0, left: 0 };

// `points`: [{ t, value }, ...] - liefert den Zeit- (x) und Wert-Bereich (y), sowie `x(t)`/`y(v)`
// Projektionsfunktionen von Datenraum in Pixelraum. `extraValues` fließt NUR in den y-Bereich ein
// (z.B. `lower`/`upper`-Bandgrenzen, ein Ziel-Wert, Meilenstein-Werte) - Punkte, die selbst keine
// x-Koordinate mitbringen. `xDomain: [min, max]` überschreibt den aus `points` abgeleiteten
// Zeitbereich (z.B. um die 12-Wochen-Prognosedomäne unabhängig von der Historienlänge zu fixieren).
export function buildScale({
  points,
  extraValues = [],
  width,
  height,
  padding = {},
  yZero = false,
  xDomain = null,
}) {
  const pad = { ...DEFAULT_PADDING, ...padding };
  const innerWidth = Math.max(0, width - pad.left - pad.right);
  const innerHeight = Math.max(0, height - pad.top - pad.bottom);

  const times = points.map((p) => p.t);
  let xMin;
  let xMax;
  if (xDomain) {
    [xMin, xMax] = xDomain;
  } else {
    xMin = times.length ? Math.min(...times) : 0;
    xMax = times.length ? Math.max(...times) : 1;
  }
  if (xMin === xMax) xMax = xMin + 1;

  const values = points.map((p) => p.value).concat(extraValues.filter((v) => v != null));
  const rawMin = values.length ? Math.min(...values) : 0;
  const rawMax = values.length ? Math.max(...values) : 1;
  const rawRange = rawMax - rawMin;
  // Review fix round 1 #1: this must match the original LineChart formula bit-for-bit - a plain
  // 5%-of-range padding compresses a realistic small-range absolute reading (e.g. e1RM 78-82kg)
  // into an axis so tight it overstates a week-to-week trend by ~3x, which is exactly the
  // "don't hide/overstate small changes" failure §53/§94 warn against. `rawRange * 0.125` keeps a
  // real trend readable; `|max| * 0.05` is the floor for a near-flat series so it doesn't collapse
  // onto a single pixel row.
  const yPad = Math.max(rawRange * 0.125, Math.abs(rawMax || 1) * 0.05);

  let yMin;
  let yMax;
  if (yZero && rawMin >= 0) {
    yMin = 0;
    yMax = rawMax + yPad;
  } else {
    yMin = rawMin - yPad;
    yMax = rawMax + yPad;
  }
  const yRange = yMax - yMin || 1;
  const xRange = xMax - xMin || 1;

  return {
    x: (t) => pad.left + ((t - xMin) / xRange) * innerWidth,
    y: (v) => pad.top + innerHeight - ((v - yMin) / yRange) * innerHeight,
    xMin,
    xMax,
    yMin,
    yMax,
    innerWidth,
    innerHeight,
  };
}

// SVG-Pfad "M x,y L x,y L x,y ..." für eine Linie. Leere/einpunktige Serien geben "" bzw. einen
// reinen "M"-Befehl zurück (kein sichtbarer Strich, aber ein gültiger Pfad).
export function toPath(points, scale) {
  if (!points || points.length === 0) return "";
  return points.map((p, i) => `${i === 0 ? "M" : "L"} ${scale.x(p.t)},${scale.y(p.value)}`).join(" ");
}

// Konfidenzband: obere Grenze vorwärts, untere Grenze rückwärts, geschlossen mit "Z" (§51 Band).
// Unter 2 Punkten gibt es keine sinnvolle Fläche - "" statt eines entarteten Pfads.
export function toBandPath(series, scale) {
  if (!series || series.length < 2) return "";
  const upper = series.map((p, i) => `${i === 0 ? "M" : "L"} ${scale.x(p.t)},${scale.y(p.upper)}`);
  const lower = series
    .slice()
    .reverse()
    .map((p) => `L ${scale.x(p.t)},${scale.y(p.lower)}`);
  return `${upper.join(" ")} ${lower.join(" ")} Z`;
}

// Nächstgelegener Punkt zu einer Pixel-x-Koordinate, ausschließlich nach x (nicht euklidisch) -
// passend für einen vertikalen Tooltip-Cursor, der unabhängig vom y-Wert dem nächsten Zeitpunkt
// folgen soll.
export function nearestPoint(points, xPixel, scale) {
  if (!points || points.length === 0) return null;
  let best = points[0];
  let bestDist = Math.abs(scale.x(points[0].t) - xPixel);
  for (let i = 1; i < points.length; i++) {
    const dist = Math.abs(scale.x(points[i].t) - xPixel);
    if (dist < bestDist) {
      bestDist = dist;
      best = points[i];
    }
  }
  return best;
}

// "Nice numbers"-Algorithmus (Heckbert) für Achsenbeschriftungen: Schrittweite ist immer 1/2/5 ×
// eine Zehnerpotenz. Ticks werden auf [min, max] beschränkt (keine Ticks außerhalb der Domäne).
function niceStep(rawStep) {
  const exponent = Math.floor(Math.log10(rawStep));
  const fraction = rawStep / 10 ** exponent;
  let niceFraction;
  if (fraction <= 1) niceFraction = 1;
  else if (fraction <= 2) niceFraction = 2;
  else if (fraction <= 5) niceFraction = 5;
  else niceFraction = 10;
  return niceFraction * 10 ** exponent;
}

export function niceTicks(min, max, count = 4) {
  if (!(max > min)) return [min];
  const step = niceStep((max - min) / Math.max(1, count));
  const ticks = [];
  const start = Math.ceil(min / step) * step;
  for (let v = start; v <= max + step * 1e-6; v += step) {
    // Rundung gegen Fließkomma-Artefakte (z.B. 19.999999999998 statt 20).
    ticks.push(Math.round(v * 1e9) / 1e9);
  }
  return ticks;
}
