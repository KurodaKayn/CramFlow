import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { en } from "./locales/en";
import { zh } from "./locales/zh";

export const supportedLanguages = ["zh", "en"] as const;
export type Language = (typeof supportedLanguages)[number];

const storageKey = "language";

function detectLanguage(): Language {
  const stored = localStorage.getItem(storageKey);
  if (stored === "zh" || stored === "en") return stored;
  return navigator.language.toLowerCase().startsWith("zh") ? "zh" : "en";
}

void i18n.use(initReactI18next).init({
  resources: {
    zh: { translation: zh },
    en: { translation: en },
  },
  lng: detectLanguage(),
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

export function applyLanguage(language: Language) {
  localStorage.setItem(storageKey, language);
  void i18n.changeLanguage(language);
}

export function currentLanguage(): Language {
  return i18n.language === "en" ? "en" : "zh";
}

/**
 * Translate a server-provided error key (e.g. "error.project_not_found").
 * Falls back to the raw string when the key is unknown so unexpected
 * server messages still surface.
 */
export function translateError(message: string): string {
  if (!message) return message;
  const key =
    message.startsWith("error.") ||
    message.startsWith("import.") ||
    message.startsWith("validation.") ||
    message.startsWith("ai.")
      ? message
      : `error.${message}`;
  const translated = i18n.t(key);
  return translated === key ? message : translated;
}

export default i18n;
