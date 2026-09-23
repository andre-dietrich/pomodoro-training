// i18n key for a trendConfidence() value (README §52: LOW/MEDIUM/HIGH) - shared by TrainingView's
// done-screen trend line and the i18n reachability test, so both build the same key.
export function confidenceKey(confidence) {
  return `progress.trend.confidence${confidence.charAt(0)}${confidence.slice(1).toLowerCase()}`;
}
