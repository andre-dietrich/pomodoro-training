function steps(exerciseId, count) {
  return Array.from({ length: count }, (_, i) => ({
    order: i + 1,
    instructionKey: `exercises.${exerciseId}.steps.${i + 1}`,
  }));
}

// Batch 10 (Mockup-Brief 2026-08-28, Trainer-Content): technique errors, same list-shape as
// steps() so training/ExerciseSheet.vue can render them identically. startPosition is a single string per
// exercise (exercises.<id>.startPosition), read directly via exercise.id in the component - no
// data-model field needed for it.
function commonErrors(exerciseId, count) {
  return Array.from({ length: count }, (_, i) => ({
    order: i + 1,
    instructionKey: `exercises.${exerciseId}.commonErrors.${i + 1}`,
  }));
}

// Redesign-Plan Batch 3: ein Bild pro Übung/Variation statt pro Text-Schritt (das alte
// step-`imageId`-Feld oben war tot - von nichts konsumiert). Pfad relativ zu src/assets/exercises/,
// siehe images.md für den Platzhalter-Workflow. images.md legt genau ein Hero-Bild pro Übung fest
// (nicht pro Variation) - alle Varianten einer Übung teilen sich dasselbe heroImage.
function heroImage(exerciseId) {
  return `${exerciseId}.svg`;
}

// §63/§78 Progressive Exercise Ladder: 5-stufige Körpergewichts-Schwierigkeitsleiter
// (regression/base/progression_1/progression_2/progression_3) für Übungen mit
// progression_type "bodyweight_ladder". WICHTIG: difficulty_rank ist die EINZIGE Quelle für
// Ordering/Auswahl-Logik (siehe chooseNextDifficultyVariation in domain/progression.js) - niemals
// elevation_cm oder Array-Reihenfolge dafür verwenden. elevation_cm ist bei push_up NICHT monoton
// mit der Schwierigkeit (regression UND progression_2 haben beide positive Werte, aber
// gegensätzliche Bedeutung: Hände- vs. Fußerhöhung), daher rein Anzeige-Metadata.
// name/notes halten (wie heroImage) einen i18n-Key, keinen Rohtext.
function variationName(exerciseId, variationId) {
  return `exercises.${exerciseId}.variations.${variationId}.name`;
}

// Kurzer Ein-Zeilen-Unterschied zur Basis-Variante (z. B. was erhöht/assistiert ist), damit ein
// Variantenwechsel in der UI eindeutig ist.
function variationNote(exerciseId, variationId) {
  return `exercises.${exerciseId}.variations.${variationId}.note`;
}

export const EXERCISES = [
  {
    id: "dumbbell_bench_press",
    movement_pattern: "horizontal_push",
    primary_muscles: ["chest", "triceps", "front_delts"],
    secondary_muscles: [],
    equipment_required: ["dumbbells", "bench"],
    unilateral: false,
    load_mode: "external_each_hand",
    rep_range_strength: [5, 8],
    rep_range_volume: [8, 15],
    default_rir_strength: [2, 3],
    default_rir_volume: [1, 3],
    progression_type: "load",
    library_difficulty: "beginner",
    variations: [{ id: "flat_bench", difficulty_rank: 1, steps: steps("dumbbell_bench_press", 10), commonErrors: commonErrors("dumbbell_bench_press", 3), heroImage: heroImage("dumbbell_bench_press") }],
  },
  {
    id: "pull_up",
    movement_pattern: "vertical_pull",
    primary_muscles: ["lats", "upper_back", "biceps"],
    secondary_muscles: [],
    equipment_required: ["pullup_bar"],
    unilateral: false,
    load_mode: "bodyweight_plus_load",
    rep_range_strength: [4, 8],
    rep_range_volume: [6, 12],
    default_rir_strength: [2, 3],
    default_rir_volume: [1, 3],
    progression_type: "bodyweight_ladder",
    library_difficulty: "advanced",
    // §32: die bestehende "pronated"-Variante (früher die einzige Variation) ist der unassistierte
    // Körpergewichts-Klimmzug, jetzt Sprosse progression_2 (rank 4) - Bandstärken sind die neuen
    // leichteren Sprossen darunter, Archer die neue schwerste Sprosse darüber.
    variations: [
      { id: "regression", difficulty_rank: 1, assistance_type: "band", assistance_level: "strong", nameKey: variationName("pull_up", "regression"), notes: variationNote("pull_up", "regression"), steps: steps("pull_up", 6), commonErrors: commonErrors("pull_up", 3), heroImage: heroImage("pull_up") },
      { id: "base", difficulty_rank: 2, assistance_type: "band", assistance_level: "medium", nameKey: variationName("pull_up", "base"), notes: variationNote("pull_up", "base"), steps: steps("pull_up", 6), commonErrors: commonErrors("pull_up", 3), heroImage: heroImage("pull_up") },
      { id: "progression_1", difficulty_rank: 3, assistance_type: "band", assistance_level: "light", nameKey: variationName("pull_up", "progression_1"), notes: variationNote("pull_up", "progression_1"), steps: steps("pull_up", 6), commonErrors: commonErrors("pull_up", 3), heroImage: heroImage("pull_up") },
      { id: "pronated", difficulty_rank: 4, assistance_type: null, assistance_level: null, nameKey: variationName("pull_up", "pronated"), notes: variationNote("pull_up", "pronated"), steps: steps("pull_up", 6), commonErrors: commonErrors("pull_up", 3), heroImage: heroImage("pull_up") },
      { id: "progression_3", difficulty_rank: 5, assistance_type: null, assistance_level: null, nameKey: variationName("pull_up", "progression_3"), notes: variationNote("pull_up", "progression_3"), steps: steps("pull_up", 6), commonErrors: commonErrors("pull_up", 3), heroImage: heroImage("pull_up") },
    ],
  },
  {
    id: "bulgarian_split_squat",
    movement_pattern: "knee_dominant",
    primary_muscles: ["quads", "glutes"],
    secondary_muscles: ["adductors"],
    equipment_required: ["dumbbells", "bench"],
    unilateral: true,
    load_mode: "external_each_hand",
    rep_range_strength: [6, 10],
    rep_range_volume: [8, 15],
    default_rir_strength: [2, 3],
    default_rir_volume: [1, 3],
    progression_type: "load",
    library_difficulty: "advanced",
    variations: [{ id: "standard", difficulty_rank: 1, steps: steps("bulgarian_split_squat", 6), commonErrors: commonErrors("bulgarian_split_squat", 3), heroImage: heroImage("bulgarian_split_squat") }],
  },
  {
    id: "dumbbell_row",
    movement_pattern: "horizontal_pull",
    primary_muscles: ["lats", "rhomboids", "traps"],
    secondary_muscles: ["rear_delts", "biceps"],
    equipment_required: ["dumbbells", "bench"],
    unilateral: true,
    load_mode: "external_each_hand",
    rep_range_strength: [6, 10],
    rep_range_volume: [8, 15],
    default_rir_strength: [2, 3],
    default_rir_volume: [1, 3],
    progression_type: "load",
    library_difficulty: "beginner",
    variations: [{ id: "standard", difficulty_rank: 1, steps: steps("dumbbell_row", 7), commonErrors: commonErrors("dumbbell_row", 3), heroImage: heroImage("dumbbell_row") }],
  },
  {
    id: "dumbbell_romanian_deadlift",
    movement_pattern: "hip_hinge",
    primary_muscles: ["hamstrings", "glutes"],
    secondary_muscles: ["spinal_erectors"],
    equipment_required: ["dumbbells"],
    unilateral: false,
    load_mode: "external_each_hand",
    rep_range_strength: [6, 10],
    rep_range_volume: [8, 15],
    default_rir_strength: [2, 3],
    default_rir_volume: [1, 3],
    progression_type: "load",
    library_difficulty: "intermediate",
    variations: [{ id: "standard", difficulty_rank: 1, steps: steps("dumbbell_romanian_deadlift", 7), commonErrors: commonErrors("dumbbell_romanian_deadlift", 3), heroImage: heroImage("dumbbell_romanian_deadlift") }],
  },
  {
    id: "dumbbell_shoulder_press",
    movement_pattern: "vertical_push",
    primary_muscles: ["shoulders", "triceps"],
    secondary_muscles: [],
    equipment_required: ["dumbbells"],
    unilateral: false,
    load_mode: "external_each_hand",
    rep_range_strength: [5, 10],
    rep_range_volume: [8, 15],
    default_rir_strength: [2, 3],
    default_rir_volume: [1, 3],
    progression_type: "load",
    library_difficulty: "intermediate",
    variations: [{ id: "standard", difficulty_rank: 1, steps: steps("dumbbell_shoulder_press", 6), commonErrors: commonErrors("dumbbell_shoulder_press", 3), heroImage: heroImage("dumbbell_shoulder_press") }],
  },
  {
    id: "push_up",
    movement_pattern: "horizontal_push",
    primary_muscles: ["chest", "triceps", "front_delts"],
    secondary_muscles: ["core"],
    equipment_required: [],
    unilateral: false,
    load_mode: "bodyweight_plus_load",
    rep_range_strength: [5, 8],
    rep_range_volume: [8, 15],
    default_rir_strength: [2, 3],
    default_rir_volume: [1, 3],
    progression_type: "bodyweight_ladder",
    library_difficulty: "intermediate",
    // §31: elevation_cm ist NICHT monoton mit der Schwierigkeit (regression UND progression_2 haben
    // beide positive Werte, aber gegensätzliche Bedeutung - Hände erhöht vs. größerer ROM bei
    // Deficit). difficulty_rank ist die einzige Quelle für Ordering/Auswahl, elevation_cm nur Anzeige.
    variations: [
      { id: "regression", difficulty_rank: 1, elevation_cm: 80, nameKey: variationName("push_up", "regression"), notes: variationNote("push_up", "regression"), steps: steps("push_up", 6), commonErrors: commonErrors("push_up", 3), heroImage: heroImage("push_up") },
      // bestehende "standard"-Variante, rank von 3 auf 2 korrigiert (= base der Ladder).
      { id: "standard", difficulty_rank: 2, elevation_cm: 0, nameKey: variationName("push_up", "standard"), notes: variationNote("push_up", "standard"), steps: steps("push_up", 6), commonErrors: commonErrors("push_up", 3), heroImage: heroImage("push_up") },
      { id: "progression_1", difficulty_rank: 3, elevation_cm: -25, nameKey: variationName("push_up", "progression_1"), notes: variationNote("push_up", "progression_1"), steps: steps("push_up", 6), commonErrors: commonErrors("push_up", 3), heroImage: heroImage("push_up") },
      { id: "progression_2", difficulty_rank: 4, elevation_cm: 12, nameKey: variationName("push_up", "progression_2"), notes: variationNote("push_up", "progression_2"), steps: steps("push_up", 6), commonErrors: commonErrors("push_up", 3), heroImage: heroImage("push_up") },
      { id: "progression_3", difficulty_rank: 5, elevation_cm: 0, nameKey: variationName("push_up", "progression_3"), notes: variationNote("push_up", "progression_3"), steps: steps("push_up", 6), commonErrors: commonErrors("push_up", 3), heroImage: heroImage("push_up") },
    ],
  },
  {
    id: "goblet_squat",
    movement_pattern: "knee_dominant",
    primary_muscles: ["quads", "glutes"],
    secondary_muscles: ["core"],
    equipment_required: ["dumbbells"],
    unilateral: false,
    load_mode: "external_total",
    rep_range_strength: [6, 10],
    rep_range_volume: [8, 15],
    default_rir_strength: [2, 3],
    default_rir_volume: [1, 3],
    progression_type: "load",
    library_difficulty: "beginner",
    variations: [{ id: "standard", difficulty_rank: 1, steps: steps("goblet_squat", 6), commonErrors: commonErrors("goblet_squat", 3), heroImage: heroImage("goblet_squat") }],
  },
  {
    id: "single_leg_romanian_deadlift",
    movement_pattern: "hip_hinge",
    primary_muscles: ["hamstrings", "glutes"],
    secondary_muscles: ["spinal_erectors"],
    equipment_required: [],
    unilateral: true,
    load_mode: "bodyweight_plus_load",
    rep_range_strength: [6, 10],
    rep_range_volume: [8, 15],
    default_rir_strength: [2, 3],
    default_rir_volume: [1, 3],
    progression_type: "load",
    library_difficulty: "advanced",
    variations: [{ id: "standard", difficulty_rank: 2, steps: steps("single_leg_romanian_deadlift", 6), commonErrors: commonErrors("single_leg_romanian_deadlift", 3), heroImage: heroImage("single_leg_romanian_deadlift") }],
  },
  {
    id: "hip_thrust",
    movement_pattern: "hip_hinge",
    primary_muscles: ["glutes"],
    secondary_muscles: ["hamstrings"],
    equipment_required: [],
    unilateral: false,
    load_mode: "bodyweight_plus_load",
    rep_range_strength: [6, 10],
    rep_range_volume: [8, 15],
    default_rir_strength: [2, 3],
    default_rir_volume: [1, 3],
    progression_type: "load",
    library_difficulty: "beginner",
    variations: [{ id: "standard", difficulty_rank: 1, steps: steps("hip_thrust", 5), commonErrors: commonErrors("hip_thrust", 3), heroImage: heroImage("hip_thrust") }],
  },
  {
    id: "lateral_raise",
    movement_pattern: "shoulder_accessory",
    primary_muscles: ["side_delts"],
    secondary_muscles: [],
    equipment_required: ["dumbbells"],
    unilateral: false,
    load_mode: "external_each_hand",
    rep_range_strength: [12, 20],
    rep_range_volume: [12, 20],
    default_rir_strength: [1, 3],
    default_rir_volume: [1, 3],
    progression_type: "load",
    library_difficulty: "beginner",
    variations: [{ id: "standard", difficulty_rank: 1, steps: steps("lateral_raise", 5), commonErrors: commonErrors("lateral_raise", 3), heroImage: heroImage("lateral_raise") }],
  },
  {
    id: "hanging_knee_raise",
    movement_pattern: "core",
    primary_muscles: ["abs"],
    secondary_muscles: [],
    equipment_required: ["pullup_bar"],
    unilateral: false,
    load_mode: "bodyweight",
    rep_range_strength: [8, 15],
    rep_range_volume: [8, 15],
    default_rir_strength: [1, 3],
    default_rir_volume: [1, 3],
    progression_type: "bodyweight_ladder",
    library_difficulty: "intermediate",
    // added_load_kg bleibt bei allen 5 Sprossen 0 - reiner Körpergewichts-Ladder ohne
    // Zusatzgewichtspfad (anders als push_up/pull_up/single_leg_calf_raise).
    variations: [
      { id: "regression", difficulty_rank: 1, added_load_kg: 0, nameKey: variationName("hanging_knee_raise", "regression"), notes: variationNote("hanging_knee_raise", "regression"), steps: steps("hanging_knee_raise", 5), commonErrors: commonErrors("hanging_knee_raise", 3), heroImage: heroImage("hanging_knee_raise") },
      // bestehende "standard"-Variante (volle Beugung), rank korrigiert zu 2 (= base der Ladder).
      { id: "standard", difficulty_rank: 2, added_load_kg: 0, nameKey: variationName("hanging_knee_raise", "standard"), notes: variationNote("hanging_knee_raise", "standard"), steps: steps("hanging_knee_raise", 5), commonErrors: commonErrors("hanging_knee_raise", 3), heroImage: heroImage("hanging_knee_raise") },
      { id: "progression_1", difficulty_rank: 3, added_load_kg: 0, nameKey: variationName("hanging_knee_raise", "progression_1"), notes: variationNote("hanging_knee_raise", "progression_1"), steps: steps("hanging_knee_raise", 5), commonErrors: commonErrors("hanging_knee_raise", 3), heroImage: heroImage("hanging_knee_raise") },
      { id: "progression_2", difficulty_rank: 4, added_load_kg: 0, nameKey: variationName("hanging_knee_raise", "progression_2"), notes: variationNote("hanging_knee_raise", "progression_2"), steps: steps("hanging_knee_raise", 5), commonErrors: commonErrors("hanging_knee_raise", 3), heroImage: heroImage("hanging_knee_raise") },
      { id: "progression_3", difficulty_rank: 5, added_load_kg: 0, nameKey: variationName("hanging_knee_raise", "progression_3"), notes: variationNote("hanging_knee_raise", "progression_3"), steps: steps("hanging_knee_raise", 5), commonErrors: commonErrors("hanging_knee_raise", 3), heroImage: heroImage("hanging_knee_raise") },
    ],
  },
  {
    id: "single_leg_calf_raise",
    movement_pattern: "calf",
    primary_muscles: ["calves"],
    secondary_muscles: [],
    equipment_required: [],
    unilateral: true,
    load_mode: "bodyweight_plus_load",
    rep_range_strength: [10, 20],
    rep_range_volume: [10, 20],
    default_rir_strength: [1, 3],
    default_rir_volume: [1, 3],
    progression_type: "bodyweight_ladder",
    library_difficulty: "beginner",
    // elevation_cm ist hier monoton mit der Schwierigkeit nutzbar (anders als push_up).
    variations: [
      { id: "regression", difficulty_rank: 1, elevation_cm: 0, nameKey: variationName("single_leg_calf_raise", "regression"), notes: variationNote("single_leg_calf_raise", "regression"), steps: steps("single_leg_calf_raise", 5), commonErrors: commonErrors("single_leg_calf_raise", 3), heroImage: heroImage("single_leg_calf_raise") },
      // bestehende "standard"-Variante (einhändiger Halt), rank von 1 auf 2 korrigiert (= base).
      { id: "standard", difficulty_rank: 2, elevation_cm: 0, nameKey: variationName("single_leg_calf_raise", "standard"), notes: variationNote("single_leg_calf_raise", "standard"), steps: steps("single_leg_calf_raise", 5), commonErrors: commonErrors("single_leg_calf_raise", 3), heroImage: heroImage("single_leg_calf_raise") },
      { id: "progression_1", difficulty_rank: 3, elevation_cm: 8, nameKey: variationName("single_leg_calf_raise", "progression_1"), notes: variationNote("single_leg_calf_raise", "progression_1"), steps: steps("single_leg_calf_raise", 5), commonErrors: commonErrors("single_leg_calf_raise", 3), heroImage: heroImage("single_leg_calf_raise") },
      { id: "progression_2", difficulty_rank: 4, elevation_cm: 8, nameKey: variationName("single_leg_calf_raise", "progression_2"), notes: variationNote("single_leg_calf_raise", "progression_2"), steps: steps("single_leg_calf_raise", 5), commonErrors: commonErrors("single_leg_calf_raise", 3), heroImage: heroImage("single_leg_calf_raise") },
      { id: "progression_3", difficulty_rank: 5, elevation_cm: 8, nameKey: variationName("single_leg_calf_raise", "progression_3"), notes: variationNote("single_leg_calf_raise", "progression_3"), steps: steps("single_leg_calf_raise", 5), commonErrors: commonErrors("single_leg_calf_raise", 3), heroImage: heroImage("single_leg_calf_raise") },
    ],
  },
];
