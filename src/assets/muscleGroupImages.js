// Statische Imports aus demselben Grund wie exerciseImages.js: Parcel kann den Dateinamen nicht zur
// Build-Zeit auflösen, wenn er erst zur Laufzeit aus der Übungs-Zielregion kommt.
import chestFrontFemale from "url:./muscle-groups/chest_front_female.png";
import chestFrontMale from "url:./muscle-groups/chest_front_male.png";
import backBackFemale from "url:./muscle-groups/back_back_female.png";
import backBackMale from "url:./muscle-groups/back_back_male.png";
import legsFrontFemale from "url:./muscle-groups/legs_front_female.png";
import legsFrontMale from "url:./muscle-groups/legs_front_male.png";
import shouldersFrontFemale from "url:./muscle-groups/shoulders_front_female.png";
import shouldersFrontMale from "url:./muscle-groups/shoulders_front_male.png";
import armsFrontFemale from "url:./muscle-groups/arms_front_female.png";
import armsFrontMale from "url:./muscle-groups/arms_front_male.png";
import coreFrontFemale from "url:./muscle-groups/core_front_female.png";
import coreFrontMale from "url:./muscle-groups/core_front_male.png";

// Jede Region hat nur eine Ansicht als Illustration (siehe src/assets/muscle-groups/) - "legs" und
// "arms" existieren zwar auch als "_back"-Variante, für die Bibliothek reicht die Vorderansicht.
const MUSCLE_GROUP_IMAGES = {
  chest: { female: chestFrontFemale, male: chestFrontMale },
  back: { female: backBackFemale, male: backBackMale },
  legs: { female: legsFrontFemale, male: legsFrontMale },
  shoulders: { female: shouldersFrontFemale, male: shouldersFrontMale },
  arms: { female: armsFrontFemale, male: armsFrontMale },
  core: { female: coreFrontFemale, male: coreFrontMale },
};

// sex: profileStore.data?.sex_for_reference_data ("male" | "female" | "unspecified" | undefined).
// Fällt bei "unspecified"/unbekannt auf "male" zurück (keine neutrale Muskelgruppen-Zeichnung vorhanden).
export function getMuscleGroupImageUrl(region, sex) {
  const images = MUSCLE_GROUP_IMAGES[region];
  if (!images) return null;
  return images[sex] ?? images.male;
}
