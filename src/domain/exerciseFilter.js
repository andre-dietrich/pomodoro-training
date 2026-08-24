export function getAvailableExercises(exercises, equipment) {
  return exercises.filter((exercise) =>
    exercise.equipment_required.every((key) => equipment[key]?.available === true),
  );
}
