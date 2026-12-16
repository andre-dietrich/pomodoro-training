// Kraftstandard-Tabellen für die Athletenmodell-Klassifikation (README §103 "Athletenmodell").
//
// WICHTIG: Diese Werte sind ANNAHMEN, keine für Pomodoro-Training gemessene Kraftstandard-Studie. Die
// relativen Standards sind aus verbreiteten (Langhantel-)Kraftstandard-Aggregationen abgeleitet und
// mit Kurzhantel-Umrechnungsfaktoren sowie ACSM-Normwerten (siehe README §99 Forschungsreferenzen)
// grob abgeglichen. Sie dienen ausschließlich einer groben Einordnung ("wo stehe ich ungefähr?"),
// nicht einer präzisen Diagnose - siehe domain/athlete/strengthLevel.js für die Klassifikationslogik,
// die diese Tabellen konsumiert.
//
// RELATIVE_STANDARDS[pattern] = Untergrenzen (>=) für relative Kraft (e1rmTotalKg / Körpergewicht in
// kg) je Level, getrennt nach Geschlecht. Bewegungsmuster ohne Eintrag existieren bewusst nicht hier
// (z. B. "core") - der Aufrufer behandelt das als "keine Klassifikation möglich" (-> null).
export const RELATIVE_STANDARDS = {
  horizontal_push: {
    male: { novice: 0.45, intermediate: 0.8, advanced: 1.1 },
    female: { novice: 0.27, intermediate: 0.49, advanced: 0.7 },
  },
  vertical_push: {
    male: { novice: 0.35, intermediate: 0.63, advanced: 0.85 },
    female: { novice: 0.22, intermediate: 0.42, advanced: 0.58 },
  },
  horizontal_pull: {
    male: { novice: 0.45, intermediate: 0.8, advanced: 1.1 },
    female: { novice: 0.27, intermediate: 0.49, advanced: 0.7 },
  },
  knee_dominant: {
    male: { novice: 0.35, intermediate: 0.6, advanced: 0.85 },
    female: { novice: 0.25, intermediate: 0.44, advanced: 0.62 },
  },
  hip_hinge: {
    male: { novice: 0.55, intermediate: 1.0, advanced: 1.35 },
    female: { novice: 0.4, intermediate: 0.75, advanced: 1.0 },
  },
};

// BODYWEIGHT_STANDARDS[exerciseId] = Untergrenzen (>=) in Wiederholungen der Standardvariante je
// Level, getrennt nach Geschlecht. Anker: README §13 (Liegestütz-Maximaltest) / §14
// (Klimmzug-Maximaltest) für den Testablauf, Stufenwerte an ACSM-Kraftausdauernormen angelehnt
// (ANNAHME). Übungen ohne Eintrag hier -> keine Klassifikation möglich (-> null).
export const BODYWEIGHT_STANDARDS = {
  push_up: {
    male: { novice: 8, intermediate: 16, advanced: 29 },
    female: { novice: 5, intermediate: 12, advanced: 21 },
  },
  pull_up: {
    male: { novice: 3, intermediate: 8, advanced: 13 },
    female: { novice: 1, intermediate: 4, advanced: 8 },
  },
};
