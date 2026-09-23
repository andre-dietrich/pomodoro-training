// README §103 Athletenmodell: Form des laufend abgeleiteten (nie persistierten) Athletenmodells.
// `buildAthleteProfile.js` komponiert dieses Objekt aus den übrigen `athlete/*`-Modulen;
// `stores/athlete.js` stellt es als reaktiven Pinia-Getter bereit.

/**
 * @typedef {Object} AthleteProfileStatic
 * @property {number|null} age - `profile.age` fortgeschrieben um die vollen Jahre seit
 *   `age_recorded_at` (§103); ohne `age_recorded_at` der gespeicherte Rohwert.
 * @property {"HIGH"|"LOW"} ageConfidence - HIGH mit `age_recorded_at`, sonst LOW.
 * @property {"male"|"female"|"unspecified"} sex - `profile.sex_for_reference_data`, sonst "unspecified".
 * @property {number|null} heightCm
 * @property {string|null} trainingExperience - `profile.training_experience`.
 * @property {string|null} primaryGoal - `profile.primary_goal`.
 */

/**
 * @typedef {Object} AthleteProfileBody
 * @property {number|null} massKg
 * @property {"measurement"|"benchmark"|"profile"|null} massSource
 * @property {string|null} massAsOf - "YYYY-MM-DD".
 * @property {number|null} massStaleDays
 * @property {number|null} mass7dAvgKg - §70 7-Tage-Mittel.
 * @property {number|null} bmi
 * @property {number|null} trendKgPerWeek - §50 Trend, null unter 4 Messpunkten in 28 Tagen.
 */

/**
 * @typedef {Object} AthleteProfileExerciseStrength
 * @property {number|null} e1rmEachKg
 * @property {number|null} e1rmTotalKg - §103: Gesamtlast, Basis für relative Kraft/Kraftlevel.
 * @property {{load_each_kg:number,reps:number,rir:number,timestamp:string,e1rmRirAdjustedKg:number|null}|null} bestSet
 * @property {"LOW"|"MEDIUM"|"HIGH"|null} e1rmConfidence
 * @property {number|null} relativeStrength - `e1rmTotalKg / massKg` (§39).
 * @property {number|null} maxReps28d
 * @property {string|null} currentVariationId
 * @property {number|null} variationRank
 * @property {"untrained"|"novice"|"intermediate"|"advanced"|null} level
 * @property {number|null} trendSlopePerWeek
 * @property {string|null} lastTrainedAt
 */

/**
 * @typedef {Object} AthleteProfilePatternStrength
 * @property {number|null} e1rmTotalKg
 * @property {number|null} relativeStrength
 * @property {"untrained"|"novice"|"intermediate"|"advanced"|null} level
 * @property {string} sourceExerciseId
 */

/**
 * @typedef {Object} AthleteProfileStrength
 * @property {Object<string, AthleteProfileExerciseStrength>} byExercise
 * @property {Object<string, AthleteProfilePatternStrength>} byPattern
 * @property {"untrained"|"novice"|"intermediate"|"advanced"|null} overallLevel - Median der
 *   Pattern-Level, null unter 2 klassifizierten Mustern (§103).
 */

/**
 * @typedef {Object} AthleteProfileRampIn
 * @property {boolean} active
 * @property {number|null} week
 * @property {number|null} sets
 * @property {[number,number]|null} rirRange
 */

/**
 * @typedef {Object} AthleteProfileWeeklySet
 * @property {string} pattern
 * @property {number} sets
 * @property {number|null} target
 */

/**
 * @typedef {Object} AthleteProfileTrainingStatus
 * @property {string|null} firstTrainingDate - erste reguläre A/B/deload-Session (§23-Ergänzung).
 * @property {number} trainingAgeWeeks
 * @property {AthleteProfileRampIn} rampIn
 * @property {number|null} adherence28d
 * @property {AthleteProfileWeeklySet[]} weeklySets
 * @property {number} sessionsLast7d
 * @property {string|null} lastSessionAt
 */

/**
 * @typedef {Object} AthleteProfileReadiness
 * @property {"LOW"|"NORMAL"|"UNKNOWN"} score - kein HIGH (§105).
 * @property {boolean} todayLogged
 * @property {string[]} reasons - i18n-Keys.
 * @property {string[]} deloadRecommendedFor - Übungs-IDs mit `detectDeloadNeeded`.
 * @property {string[]} plateauSuspectedFor - Übungs-IDs mit `detectPlateau`.
 */

/**
 * @typedef {Object} AthleteProfileProvenanceInputs
 * @property {string|null} profileUpdatedAt
 * @property {string|null} lastMeasurementDate
 * @property {string|null} lastBenchmarkDate
 * @property {number} setLogCount
 * @property {number} recoveryLogCount
 */

/**
 * @typedef {Object} AthleteProfileProvenanceConfidence
 * @property {"LOW"|"MEDIUM"|"HIGH"} body
 * @property {"LOW"|"MEDIUM"|"HIGH"} strength
 * @property {"LOW"|"MEDIUM"|"HIGH"} readiness
 */

/**
 * @typedef {Object} AthleteProfileProvenance
 * @property {string|null} builtAt - ISO-Timestamp von `now`.
 * @property {AthleteProfileProvenanceInputs} inputs
 * @property {AthleteProfileProvenanceConfidence} confidence
 * @property {string|null} version - Memo-Key, ändert sich mit jeder neuen Eingabe.
 */

/**
 * @typedef {Object} AthleteProfile
 * @property {AthleteProfileStatic} static
 * @property {AthleteProfileBody} body
 * @property {AthleteProfileStrength} strength
 * @property {AthleteProfileTrainingStatus} trainingStatus
 * @property {AthleteProfileReadiness} readiness
 * @property {AthleteProfileProvenance} provenance
 */

// README §103: "Fehlt das Profil, liefert das Modell ein leeres, aber gültiges Ergebnis - alle
// Kraftlevel/Konfidenzen bleiben null/LOW, nichts wird geraten." `buildAthleteProfile` gibt dies
// zurück, sobald `profile == null` ist (nur `provenance.inputs` wird dort noch mit den tatsächlich
// vorhandenen Zählern befüllt - siehe buildAthleteProfile.js).
export function emptyAthleteProfile() {
  return {
    static: {
      age: null,
      ageConfidence: "LOW",
      sex: "unspecified",
      heightCm: null,
      trainingExperience: null,
      primaryGoal: null,
    },
    body: {
      massKg: null,
      massSource: null,
      massAsOf: null,
      massStaleDays: null,
      mass7dAvgKg: null,
      bmi: null,
      trendKgPerWeek: null,
    },
    strength: {
      byExercise: {},
      byPattern: {},
      overallLevel: null,
    },
    trainingStatus: {
      firstTrainingDate: null,
      trainingAgeWeeks: 0,
      rampIn: { active: false, week: null, sets: null, rirRange: null },
      adherence28d: null,
      weeklySets: [],
      sessionsLast7d: 0,
      lastSessionAt: null,
    },
    readiness: {
      score: "UNKNOWN",
      todayLogged: false,
      reasons: [],
      deloadRecommendedFor: [],
      plateauSuspectedFor: [],
    },
    provenance: {
      builtAt: null,
      inputs: {
        profileUpdatedAt: null,
        lastMeasurementDate: null,
        lastBenchmarkDate: null,
        setLogCount: 0,
        recoveryLogCount: 0,
      },
      confidence: { body: "LOW", strength: "LOW", readiness: "LOW" },
      version: null,
    },
  };
}
