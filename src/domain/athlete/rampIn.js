// README §23 Einstieg für untrainierte Nutzer:innen (+ Ergänzung, Abschnitt zum Zeitpunkt dieses
// Tasks noch nicht geschrieben - siehe SDD-Plan Task 9): die Sätze/RIR-Rampe gilt nur für
// `training_experience` "none"/"beginner" (§6 Nutzerprofil) - "returning" hat zwar Trainingslücken,
// aber schon Technik-/Belastungserfahrung, und startet daher wie erfahrene Nutzer:innen direkt
// mit dem vollen Plan.
const ELIGIBLE_EXPERIENCE = ["none", "beginner"];

// Woche -> {Arbeitssätze, RIR-Bereich} laut Standard-Onboarding-Tabelle in §23. Woche 4+ ist
// bewusst nicht enthalten (§23: "Ziel-RIR gemäß Trainingsplan" - kein Rampen-Eintrag mehr).
const RAMP_TABLE = {
  1: { sets: 1, rirRange: [3, 4] },
  2: { sets: 1, rirRange: [2, 3] },
  3: { sets: 2, rirRange: [2, 3] },
};

// §23-Ergänzung: Woche 1 beginnt mit der ersten regulären A/B/deload-Session; solange noch keine
// Session existiert (trainingAgeWeeks === 0, siehe trainingStatus.js), zählt das bereits wie Woche 1.
export function getRampInPhase({ trainingExperience, trainingAgeWeeks }) {
  const eligible = ELIGIBLE_EXPERIENCE.includes(trainingExperience);
  const week = trainingAgeWeeks === 0 ? 1 : trainingAgeWeeks;
  const row = RAMP_TABLE[week];

  if (!eligible || !row) {
    return { active: false, week: null, sets: null, rirRange: null };
  }

  return { active: true, week, sets: row.sets, rirRange: row.rirRange };
}

// Wendet die Rampen-Phase auf ein reguläres Plan-Ziel (`{repRange, rirRange}`, z.B. aus
// planGenerator.getTargetForExercise) an. Der Wiederholungsbereich bleibt immer der des Plans -
// nur Sätze und RIR-Zielband werden während der Rampe ersetzt (§23: "Rampen-Sätze werden mit
// Basisregeln bewertet" - die Bewertungsregeln selbst bleiben also unangetastet). Ohne aktive
// Rampe bleiben Ziel und Basissatzzahl unverändert.
export function applyRampIn(target, baseSets, phase) {
  if (!phase.active) {
    return { repRange: target.repRange, rirRange: target.rirRange, sets: baseSets };
  }
  return { repRange: target.repRange, rirRange: phase.rirRange, sets: phase.sets };
}
