// Strichzeichnungen (siehe images.md). Statische Imports statt new URL(`...${name}`),
// weil Parcel den Dateinamen nicht zur Build-Zeit auflösen kann - er kommt erst zur Laufzeit aus
// den Exercise-Daten.
import dumbbellBenchPress from "url:./exercises/dumbbell_bench_press.svg";
import pullUp from "url:./exercises/pull_up.svg";
import bulgarianSplitSquat from "url:./exercises/bulgarian_split_squat.svg";
import dumbbellRow from "url:./exercises/dumbbell_row.svg";
import dumbbellRomanianDeadlift from "url:./exercises/dumbbell_romanian_deadlift.svg";
import singleLegRomanianDeadlift from "url:./exercises/single_leg_romanian_deadlift.svg";
import dumbbellShoulderPress from "url:./exercises/dumbbell_shoulder_press.svg";
import pushUp from "url:./exercises/push_up.svg";
import gobletSquat from "url:./exercises/goblet_squat.svg";
import hipThrust from "url:./exercises/hip_thrust.svg";
import lateralRaise from "url:./exercises/lateral_raise.svg";
import hangingKneeRaise from "url:./exercises/hanging_knee_raise.svg";
import singleLegCalfRaise from "url:./exercises/single_leg_calf_raise.svg";

const HERO_IMAGES = {
  "dumbbell_bench_press.svg": dumbbellBenchPress,
  "pull_up.svg": pullUp,
  "bulgarian_split_squat.svg": bulgarianSplitSquat,
  "dumbbell_row.svg": dumbbellRow,
  "dumbbell_romanian_deadlift.svg": dumbbellRomanianDeadlift,
  "single_leg_romanian_deadlift.svg": singleLegRomanianDeadlift,
  "dumbbell_shoulder_press.svg": dumbbellShoulderPress,
  "push_up.svg": pushUp,
  "goblet_squat.svg": gobletSquat,
  "hip_thrust.svg": hipThrust,
  "lateral_raise.svg": lateralRaise,
  "hanging_knee_raise.svg": hangingKneeRaise,
  "single_leg_calf_raise.svg": singleLegCalfRaise,
};

// Finale, gegenderte Illustrationen (siehe images.md) - eine je Übung und Geschlecht.
import dumbbellBenchPressFemale from "url:./exercises/dumbbell_bench_press_female.png";
import dumbbellBenchPressMale from "url:./exercises/dumbbell_bench_press_male.png";
import pullUpFemale from "url:./exercises/pull_up_female.png";
import pullUpMale from "url:./exercises/pull_up_male.png";
import bulgarianSplitSquatFemale from "url:./exercises/bulgarian_split_squat_female.png";
import bulgarianSplitSquatMale from "url:./exercises/bulgarian_split_squat_male.png";
import dumbbellRowFemale from "url:./exercises/dumbbell_row_female.png";
import dumbbellRowMale from "url:./exercises/dumbbell_row_male.png";
import dumbbellRomanianDeadliftFemale from "url:./exercises/dumbbell_romanian_deadlift_female.png";
import dumbbellRomanianDeadliftMale from "url:./exercises/dumbbell_romanian_deadlift_male.png";
import singleLegRomanianDeadliftFemale from "url:./exercises/single_leg_romanian_deadlift_female.png";
import singleLegRomanianDeadliftMale from "url:./exercises/single_leg_romanian_deadlift_male.png";
import dumbbellShoulderPressFemale from "url:./exercises/dumbbell_shoulder_press_female.png";
import dumbbellShoulderPressMale from "url:./exercises/dumbbell_shoulder_press_male.png";
import pushUpFemale from "url:./exercises/push_up_female.png";
import pushUpMale from "url:./exercises/push_up_male.png";
import gobletSquatFemale from "url:./exercises/goblet_squat_female.png";
import gobletSquatMale from "url:./exercises/goblet_squat_male.png";
import hipThrustFemale from "url:./exercises/hip_thrust_female.png";
import hipThrustMale from "url:./exercises/hip_thrust_male.png";
import lateralRaiseFemale from "url:./exercises/lateral_raise_female.png";
import lateralRaiseMale from "url:./exercises/lateral_raise_male.png";
import hangingKneeRaiseFemale from "url:./exercises/hanging_knee_raise_female.png";
import hangingKneeRaiseMale from "url:./exercises/hanging_knee_raise_male.png";
import singleLegCalfRaiseFemale from "url:./exercises/single_leg_calf_raise_female.png";
import singleLegCalfRaiseMale from "url:./exercises/single_leg_calf_raise_male.png";

const HERO_IMAGES_BY_SEX = {
  dumbbell_bench_press: { female: dumbbellBenchPressFemale, male: dumbbellBenchPressMale },
  pull_up: { female: pullUpFemale, male: pullUpMale },
  bulgarian_split_squat: { female: bulgarianSplitSquatFemale, male: bulgarianSplitSquatMale },
  dumbbell_row: { female: dumbbellRowFemale, male: dumbbellRowMale },
  dumbbell_romanian_deadlift: { female: dumbbellRomanianDeadliftFemale, male: dumbbellRomanianDeadliftMale },
  single_leg_romanian_deadlift: { female: singleLegRomanianDeadliftFemale, male: singleLegRomanianDeadliftMale },
  dumbbell_shoulder_press: { female: dumbbellShoulderPressFemale, male: dumbbellShoulderPressMale },
  push_up: { female: pushUpFemale, male: pushUpMale },
  goblet_squat: { female: gobletSquatFemale, male: gobletSquatMale },
  hip_thrust: { female: hipThrustFemale, male: hipThrustMale },
  lateral_raise: { female: lateralRaiseFemale, male: lateralRaiseMale },
  hanging_knee_raise: { female: hangingKneeRaiseFemale, male: hangingKneeRaiseMale },
  single_leg_calf_raise: { female: singleLegCalfRaiseFemale, male: singleLegCalfRaiseMale },
};

// sex: profileStore.data?.sex_for_reference_data ("male" | "female" | "unspecified" | undefined).
// Fällt bei "unspecified"/unbekannt/fehlendem Bild auf die neutrale Platzhalter-Zeichnung zurück.
export function getHeroImageUrl(heroImage, sex) {
  const exerciseId = heroImage.replace(/\.svg$/, "");
  return HERO_IMAGES_BY_SEX[exerciseId]?.[sex] ?? HERO_IMAGES[heroImage] ?? null;
}
