import { RELATIVE_STANDARDS, BODYWEIGHT_STANDARDS } from "../../data/strengthStandards.js";

// README §103 "Athletenmodell": vier Kraftlevel, aufsteigend geordnet. Die Reihenfolge dieses Arrays
// ist selbst Teil der Schnittstelle - andere Domain-Module (z. B. für den Median über
// Bewegungsmuster-Level oder für "nächste Stufe") verlassen sich auf STRENGTH_LEVELS.indexOf(level).
export const STRENGTH_LEVELS = ["untrained", "novice", "intermediate", "advanced"];

// README §103: „rät keine Lasten" - Alter wirkt nur als grober Abschlag auf die Kraftstandard-
// Schwellen (ältere Athlet:innen erreichen ein Level bei etwas geringerer relativer Kraft/Wdh-Zahl),
// niemals als Vorschlag für ein konkretes Trainingsgewicht. Ab 40 Jahren -5% Schwelle pro Dekade,
// linear interpoliert; kein Alter bekannt -> kein Abschlag.
export function ageFactor(age) {
  if (age === null || age === undefined) return 1;
  return 1 - 0.05 * Math.max(0, (age - 40) / 10);
}

// Schwellen für ein Level-Set (novice/intermediate/advanced) für ein gegebenes Geschlecht auflösen.
// "unspecified" oder fehlendes Geschlecht -> Mittel aus männlichen und weiblichen Schwellen (grobe
// Einordnung ohne Geschlechtsangabe, siehe README §103).
function resolveSexThresholds(standardsForPattern, sex) {
  if (sex === "male" || sex === "female") return standardsForPattern[sex];
  const male = standardsForPattern.male;
  const female = standardsForPattern.female;
  const merged = {};
  for (const level of Object.keys(male)) {
    merged[level] = (male[level] + female[level]) / 2;
  }
  return merged;
}

function scaledThresholds(standardsForPattern, sex, age) {
  const thresholds = resolveSexThresholds(standardsForPattern, sex);
  const factor = ageFactor(age);
  const scaled = {};
  for (const [level, value] of Object.entries(thresholds)) {
    scaled[level] = value * factor;
  }
  return scaled;
}

// Höchstes Level, dessen (bereits alters-/geschlechtsskalierte) Schwelle `value` erreicht oder
// überschreitet; unter der novice-Schwelle -> "untrained".
function classifyAgainstThresholds(value, thresholds) {
  let level = "untrained";
  for (const candidate of ["novice", "intermediate", "advanced"]) {
    if (value >= thresholds[candidate]) level = candidate;
  }
  return level;
}

export function classifyRelativeStrength({ pattern, relativeStrength, sex, age }) {
  const standardsForPattern = RELATIVE_STANDARDS[pattern];
  if (!standardsForPattern) return null;
  const thresholds = scaledThresholds(standardsForPattern, sex, age);
  return classifyAgainstThresholds(relativeStrength, thresholds);
}

export function classifyBodyweightReps({ exerciseId, variationRank, maxReps, sex, age }) {
  const standardsForExercise = BODYWEIGHT_STANDARDS[exerciseId];
  if (!standardsForExercise) return null;
  const thresholds = scaledThresholds(standardsForExercise, sex, age);
  let level = classifyAgainstThresholds(maxReps, thresholds);

  // Klimmzug-Sonderregel: Wiederholungen in einer assistierten Variante (difficulty_rank <= 3, siehe
  // src/data/exercises.js) sind nicht mit Wiederholungen der vollen Körpergewichtsvariante
  // vergleichbar - das Ergebnis wird daher auf höchstens "novice" gedeckelt.
  if (exerciseId === "pull_up" && variationRank <= 3) {
    if (STRENGTH_LEVELS.indexOf(level) > STRENGTH_LEVELS.indexOf("novice")) {
      level = "novice";
    }
  }

  return level;
}

// Nächste Schwelle oberhalb des aktuellen Levels - für Prognose-Ceiling und Zielvorschläge (spätere
// Tasks). null, wenn das Muster unbekannt ist oder bereits "advanced" erreicht ist.
export function nextLevelThreshold({ pattern, level, sex, age }) {
  const standardsForPattern = RELATIVE_STANDARDS[pattern];
  if (!standardsForPattern) return null;

  const currentIndex = STRENGTH_LEVELS.indexOf(level);
  if (currentIndex === -1 || currentIndex === STRENGTH_LEVELS.length - 1) return null;

  const nextLevel = STRENGTH_LEVELS[currentIndex + 1];
  const thresholds = scaledThresholds(standardsForPattern, sex, age);
  const relativeStrengthValue = thresholds[nextLevel];
  if (relativeStrengthValue === undefined) return null;

  return { level: nextLevel, relativeStrength: relativeStrengthValue };
}

// Gegenstück zu nextLevelThreshold für Körpergewichtsübungen (§103 "Körpergewichtsübungen"): die
// nächste Wiederholungs-Schwelle einer Übung wie push_up/pull_up, für die Progress-UI-Popover
// (Task 25, "Nächste Stufe ab {x} Wdh"). Wie nextLevelThreshold null bei unbekannter Übung oder
// bereits "advanced". Die Schwelle wird aufgerundet (>=-Untergrenze; ein Alters-Abschlag darf nie in
// einen konkreten Bruchteil einer Wiederholung münden, README §103 "rät keine Lasten"/keine
// erfundene Präzision).
export function nextBodyweightRepsThreshold({ exerciseId, level, sex, age }) {
  const standardsForExercise = BODYWEIGHT_STANDARDS[exerciseId];
  if (!standardsForExercise) return null;

  const currentIndex = STRENGTH_LEVELS.indexOf(level);
  if (currentIndex === -1 || currentIndex === STRENGTH_LEVELS.length - 1) return null;

  const nextLevel = STRENGTH_LEVELS[currentIndex + 1];
  const thresholds = scaledThresholds(standardsForExercise, sex, age);
  const repsValue = thresholds[nextLevel];
  if (repsValue === undefined) return null;

  return { level: nextLevel, reps: Math.ceil(repsValue) };
}
