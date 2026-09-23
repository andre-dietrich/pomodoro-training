// UI-Layer-Formatierung (Datum/Zahlen), ausschließlich für Anzeige-Zwecke - keine Domain-Logik,
// daher hier (statt src/domain/) und ohne §N-Zitat. Alles über Intl, damit de/en (und künftige
// Locales) konsistent mit dem Rest der App (vue-i18n) formatiert werden.

// Intl's own locale-aware short-month abbreviation (e.g. German "Sept.") carries a trailing period
// for some months but not others - inconsistent for a fixed UI pattern like "23. Sep"/"Sep 23", so
// it's stripped here once and reused by every style below.
function monthShort(date, locale) {
  return new Intl.DateTimeFormat(locale, { month: "short" }).format(date).replace(/\.$/, "");
}

function weekdayLong(date, locale) {
  return new Intl.DateTimeFormat(locale, { weekday: "long" }).format(date);
}

function isGerman(locale) {
  return typeof locale === "string" && locale.toLowerCase().startsWith("de");
}

// date/locale are read via local getters (getDate/getMonth), matching domain/date.js's
// toLocalDateString - never toISOString/getUTC*, which would shift near local midnight.
export function formatDate(date, locale, { style = "medium" } = {}) {
  const de = isGerman(locale);
  const day = date.getDate();
  const month = String(date.getMonth() + 1).padStart(2, "0");

  if (style === "short") {
    return de ? `${String(day).padStart(2, "0")}.${month}.` : `${monthShort(date, locale)} ${day}`;
  }

  if (style === "weekday") {
    const weekday = weekdayLong(date, locale);
    return de ? `${weekday}, ${day}. ${monthShort(date, locale)}` : `${weekday}, ${monthShort(date, locale)} ${day}`;
  }

  // "medium" (default)
  return de ? `${day}. ${monthShort(date, locale)}` : `${monthShort(date, locale)} ${day}`;
}

// Integers are shown without decimals ("20 kg", not "20,0 kg"); non-integers always use `decimals`
// fraction digits, with the locale's own decimal separator (comma for de, dot for en).
export function formatKg(n, locale, { decimals = 1 } = {}) {
  const minimumFractionDigits = Number.isInteger(n) ? 0 : decimals;
  const formatted = new Intl.NumberFormat(locale, { minimumFractionDigits, maximumFractionDigits: decimals }).format(n);
  return `${formatted} kg`;
}

// Signed delta: "+0,4 kg" / "−0,3 kg" (U+2212, not a hyphen-minus) / "±0" for exactly zero, where
// zero deliberately never carries a sign or decimals - a delta of nothing is neither up nor down.
// Review fix round 1 #5a: a unit that is itself a rate suffix (starts with "/", e.g. "/Wo"/"/wk"
// for a slope chip with no base unit) joins WITHOUT a space ("−0,3/Wo", not "−0,3 /Wo") - it reads
// as part of the number, not a separate unit word.
export function formatDelta(n, locale, unit = "", { decimals = 1 } = {}) {
  const separator = unit.startsWith("/") ? "" : " ";
  if (n === 0) return unit ? `±0${separator}${unit}` : "±0";
  const sign = n > 0 ? "+" : "−";
  const value = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(n));
  return unit ? `${sign}${value}${separator}${unit}` : `${sign}${value}`;
}

// n is a fraction (0..1), matching Intl's own percent-style contract - callers already computing a
// 0-100 number (e.g. Math.round(x * 100)) divide back by 100 before calling this.
export function formatPercent(n, locale) {
  return new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(n);
}

// Plain locale-aware decimal, no unit (BMI, relative-strength multiplier "0,62x Körpergewicht" -
// the "x Körpergewicht"/"kg/lb"-style suffix is added by the caller's i18n string, not here).
export function formatDecimal(n, locale, { decimals = 1 } = {}) {
  return new Intl.NumberFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n);
}

// Signed weekly rate: "+0,4 kg/Wo" (de) / "+0.4 kg/wk" (en); without a base unit just "/Wo"/"/wk",
// joined without a space by formatDelta ("−0,3/Wo"). The one place the per-week suffix is spelled.
export function formatRatePerWeek(n, locale, unit = "kg", { decimals = 1 } = {}) {
  const perWeek = isGerman(locale) ? "Wo" : "wk";
  return formatDelta(n, locale, unit ? `${unit}/${perWeek}` : `/${perWeek}`, { decimals });
}
