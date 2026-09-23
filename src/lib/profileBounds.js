// Shared min/max bounds for the profile's numeric fields (age/height/body mass). Task 29 review
// fix round 1: onboarding/AboutYouStep.vue and progress/ProfileEditSheet.vue each hardcoded their
// own copy and had drifted apart (age 14 vs. 18) - one canonical source now, used by both NumberField
// props and AboutYouStep's own validity check.
export const PROFILE_BOUNDS = {
  age: { min: 14, max: 99 },
  height_cm: { min: 120, max: 230 },
  body_mass_kg: { min: 30, max: 250 },
};
