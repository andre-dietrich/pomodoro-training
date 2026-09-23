// Body-region grouping for the exercise library filter UI. Not training logic (no README
// section governs it) - just a coarser view over primary_muscles for filter chips. Nutzer-Wunsch
// 2026-08-28: als sekundärer Filter (hinter dem "Filter"-Toggle) wieder eingesetzt, nachdem der
// primäre Kategorie-Filter auf die Mockup-Seite-6-Tabs (movement_pattern) umgestellt wurde - beide
// Taxonomien haben eigenständigen Nutzen (Zielmuskel vs. Bewegungsmuster), kein Widerspruch.
const MUSCLE_TO_REGION = {
  chest: "chest",
  lats: "back",
  upper_back: "back",
  rhomboids: "back",
  traps: "back",
  rear_delts: "back",
  spinal_erectors: "back",
  quads: "legs",
  glutes: "legs",
  hamstrings: "legs",
  adductors: "legs",
  calves: "legs",
  shoulders: "shoulders",
  front_delts: "shoulders",
  side_delts: "shoulders",
  triceps: "arms",
  biceps: "arms",
  abs: "core",
  core: "core",
};

export const BODY_REGIONS = ["chest", "back", "legs", "shoulders", "arms", "core"];
export const EQUIPMENT_TAGS = ["none", "dumbbells", "bench", "pullup_bar"];
export const DIFFICULTY_LEVELS = ["beginner", "intermediate", "advanced"];

export function getBodyRegion(exercise) {
  return MUSCLE_TO_REGION[exercise.primary_muscles[0]] ?? null;
}

// Mockup-Brief 2026-08-28, Seite 6: primäre Bibliotheks-Navigation sind 5 Bewegungs-Kategorie-Tabs
// (Drücken/Ziehen/Beine/Hüfte/Core), nicht die 6 Muskelregionen oben - andere Taxonomie
// (Bewegungsmuster statt Zielmuskel), reine UI-Gruppierung über movement_pattern (existiert bereits
// aus Batch 6/10), keine neue Trainingslogik. calf zählt hier zu "legs" (kein eigener Mockup-Tab).
const PATTERN_TO_CATEGORY = {
  horizontal_push: "push",
  vertical_push: "push",
  shoulder_accessory: "push",
  horizontal_pull: "pull",
  vertical_pull: "pull",
  knee_dominant: "legs",
  calf: "legs",
  hip_hinge: "hip",
  core: "core",
};

export const MOVEMENT_CATEGORIES = ["push", "pull", "legs", "hip", "core"];

export function getMovementCategory(exercise) {
  return PATTERN_TO_CATEGORY[exercise.movement_pattern] ?? null;
}

export function getEquipmentTags(exercise) {
  return exercise.equipment_required.length === 0 ? ["none"] : exercise.equipment_required;
}

// Mockup-Brief 2026-08-28, Seite 6: farbige Difficulty-Badges statt reinem Text - Wiederverwendung
// der bestehenden success/warning/danger-Tokens statt neuer Farben.
const DIFFICULTY_TONE = { beginner: "success", intermediate: "warning", advanced: "danger" };

export function getDifficultyTone(level) {
  return DIFFICULTY_TONE[level] ?? "warning";
}

// Nutzer-Entscheidung 2026-08-28 ("Ähnliche Übungen anzeigen"): reine UI-Bequemlichkeit, keine
// Trainingslogik - Übungen mit gleichem Bewegungsmuster oder überschneidenden Zielmuskeln, grob nach
// Übereinstimmung sortiert.
export function getSimilarExercises(exercise, allExercises, limit = 4) {
  return allExercises
    .filter((candidate) => candidate.id !== exercise.id)
    .map((candidate) => ({
      exercise: candidate,
      score:
        (candidate.movement_pattern === exercise.movement_pattern ? 2 : 0) +
        candidate.primary_muscles.filter((muscle) => exercise.primary_muscles.includes(muscle)).length,
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.exercise);
}
