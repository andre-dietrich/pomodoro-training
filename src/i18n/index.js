import { createI18n } from "vue-i18n";
import de from "./de.json";
import en from "./en.json";
import exercisesDe from "./exercises.de.json";
import exercisesEn from "./exercises.en.json";

function detectLocale() {
  const saved = localStorage.getItem("microstrength.locale");
  if (saved === "de" || saved === "en") return saved;
  return navigator.language.startsWith("de") ? "de" : "en";
}

export const i18n = createI18n({
  legacy: false,
  locale: detectLocale(),
  fallbackLocale: "en",
  messages: {
    de: { ...de, exercises: exercisesDe },
    en: { ...en, exercises: exercisesEn },
  },
});
