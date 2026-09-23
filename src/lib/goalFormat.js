// UI-Layer-Formatierung für Ziele (README §106) und Szenario-Meilensteine (§107) - reine Anzeige,
// keine Domain-Logik. Geteilt von Heute (OnTrackCard) und Fortschritt › Prognose & Ziele, damit ein
// Ziel überall gleich betitelt wird. `t`/`locale` kommen vom Aufrufer (useI18n), diese Datei
// importiert bewusst kein Vue.
import { formatKg, formatDelta } from "./format.js";

// "YYYY-MM-DD" -> lokales Datum (nie `new Date("YYYY-MM-DD")`, das wäre UTC-Mitternacht).
export function dateFromStr(dateStr) {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day);
}

// Faktor "× Körpergewicht": 1–2 Nachkommastellen ("1,0", "0,85").
export function formatRatio(value, locale) {
  return new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 2 }).format(value);
}

// Anzeige eines Zielwerts in der Einheit seines Typs: kg (Körpergewicht/Maximum), Faktor
// (relative Kraft, "0,85"), Wiederholungen (Ganzzahl).
export function formatGoalValue(type, value, locale) {
  if (value == null) return "—";
  if (type === "body_mass" || type === "exercise_e1rm") return formatKg(value, locale);
  if (type === "relative_strength") return formatRatio(value, locale);
  return String(Math.round(value));
}

export function goalTitle(goal, t, locale) {
  const exercise = goal.exercise_id ? t(`exercises.${goal.exercise_id}.name`) : "";
  return t(`goals.title.${goal.type}`, { exercise, value: formatGoalValue(goal.type, goal.target_value, locale) });
}

// Wochenrate eines Ziels ("−0,4 kg/Wo", "+1,2 Wdh/Wo", "+0,02/Wo").
export function formatGoalRate(type, rate, t, locale) {
  if (rate == null) return null;
  const perWeek = t("forecast.perWeek");
  if (type === "body_mass" || type === "exercise_e1rm") return formatDelta(rate, locale, `kg/${perWeek}`);
  if (type === "relative_strength") return formatDelta(rate, locale, `/${perWeek}`, { decimals: 2 });
  return formatDelta(rate, locale, `${t("forecast.unitReps")}/${perWeek}`);
}

// Kennzahl-Schlüssel eines Meilensteins - dieselben Keys wie `scenario.buckets[].byKey`
// (bodyMass | bmi | exercise:<id>), damit Chart/Szenario-Card nach der gewählten Kennzahl filtern
// können. relative_strength-Ziele liefern im Szenario keinen Meilenstein (scenario.js), daher null.
export function milestoneMetricKey(milestone, goalsById = {}) {
  const { kind, params = {} } = milestone;
  if (kind === "bmi") return "bmi";
  if (kind === "goal") {
    const goal = goalsById[params.goalId];
    const type = goal?.type ?? params.type;
    if (type === "body_mass") return "bodyMass";
    const exerciseId = goal?.exercise_id;
    return exerciseId ? `exercise:${exerciseId}` : null;
  }
  return params.exerciseId ? `exercise:${params.exerciseId}` : null;
}

// Übersetzt `scenario.milestone.*` mit angereicherten Parametern (Übungsname, Kraftniveau-Label,
// Zieltitel, lokalisierte Zahlen) - scenario.js liefert nur Rohwerte/IDs.
// `short: true` -> Kurzform für die Chart-Beschriftung (`scenario.milestoneShort.*`), die Übung ist
// dort bereits durch die gewählte Kennzahl klar.
export function milestoneLabel(milestone, { t, locale, goalsById = {}, short = false }) {
  const { kind, params = {} } = milestone;
  const labelKey = short
    ? `scenario.milestoneShort.${milestone.labelKey.split(".").pop()}`
    : milestone.labelKey;
  const exercise = params.exerciseId ? t(`exercises.${params.exerciseId}.name`) : "";

  if (kind === "goal") {
    const goal = goalsById[params.goalId] ?? { type: params.type, target_value: params.targetValue, exercise_id: null };
    return t(labelKey, { title: goalTitle(goal, t, locale) });
  }
  if (kind === "level") return t(labelKey, { exercise, level: t(`athlete.level.${params.level}`) });
  if (kind === "relative") return t(labelKey, { exercise, ratio: formatRatio(params.ratio, locale) });
  if (kind === "bmi") return t(labelKey, { bmi: params.bmi });
  return t(labelKey, { exercise, reps: params.reps });
}

// Wochenbereich eines Meilensteins: "Woche 4–6", "Woche 5" (gleich), "ab Woche 9" (offen).
export function formatWeekRange(weekRange, t) {
  const earliest = Math.round(weekRange.earliest);
  const latest = weekRange.latest != null ? Math.round(weekRange.latest) : null;
  if (latest == null) return t("scenario.weekFrom", { earliest });
  if (latest === earliest) return t("scenario.week", { week: earliest });
  return t("scenario.weekRange", { earliest, latest });
}
