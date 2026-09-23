// excludedIds: persönliche Verfügbarkeits-Markierung (Nutzer-Entscheidung 2026-08-28) - ergänzt die
// Equipment-Filterung um manuelle Ausnahmen (z.B. Verletzung, fehlender Platz), kein README-Punkt.
export function getAvailableExercises(exercises, equipment, excludedIds = []) {
  return exercises.filter(
    (exercise) =>
      exercise.equipment_required.every((key) => equipment?.[key]?.available === true) &&
      !excludedIds.includes(exercise.id),
  );
}
