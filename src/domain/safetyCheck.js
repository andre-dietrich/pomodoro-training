export const SAFETY_CHECK_QUESTIONS = [
  { id: "currentInjury", labelKey: "onboarding.steps.safety.currentInjury" },
  { id: "doctorRestriction", labelKey: "onboarding.steps.safety.doctorRestriction" },
  { id: "unexplainedChestPain", labelKey: "onboarding.steps.safety.unexplainedChestPain" },
  { id: "recurringDizzinessOrFainting", labelKey: "onboarding.steps.safety.recurringDizzinessOrFainting" },
  { id: "acuteShortnessOfBreath", labelKey: "onboarding.steps.safety.acuteShortnessOfBreath" },
  { id: "severeJointPain", labelKey: "onboarding.steps.safety.severeJointPain" },
  { id: "recentSurgery", labelKey: "onboarding.steps.safety.recentSurgery" },
  { id: "otherMedicalReason", labelKey: "onboarding.steps.safety.otherMedicalReason" },
];

export function evaluateSafetyCheck(answers) {
  const cleared = SAFETY_CHECK_QUESTIONS.every((q) => answers[q.id] === false);
  return cleared ? "CLEARED" : "MEDICAL_CLEARANCE_REQUIRED";
}
