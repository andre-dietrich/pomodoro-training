export const SAFETY_CHECK_QUESTIONS = [
  { id: "currentInjury", labelKey: "onboarding.safety.currentInjury" },
  { id: "doctorRestriction", labelKey: "onboarding.safety.doctorRestriction" },
  { id: "unexplainedChestPain", labelKey: "onboarding.safety.unexplainedChestPain" },
  { id: "recurringDizzinessOrFainting", labelKey: "onboarding.safety.recurringDizzinessOrFainting" },
  { id: "acuteShortnessOfBreath", labelKey: "onboarding.safety.acuteShortnessOfBreath" },
  { id: "severeJointPain", labelKey: "onboarding.safety.severeJointPain" },
  { id: "recentSurgery", labelKey: "onboarding.safety.recentSurgery" },
  { id: "otherMedicalReason", labelKey: "onboarding.safety.otherMedicalReason" },
];

export function evaluateSafetyCheck(answers) {
  const cleared = SAFETY_CHECK_QUESTIONS.every((q) => answers[q.id] === false);
  return cleared ? "CLEARED" : "MEDICAL_CLEARANCE_REQUIRED";
}
