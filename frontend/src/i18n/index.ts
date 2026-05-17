import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import en from "./locales/en.json";
import kn from "./locales/kn.json";

void i18n.use(initReactI18next).init({
  lng: typeof window !== "undefined" ? localStorage.getItem("preferred_lang") ?? "en" : "en",
  fallbackLng: "en",
  resources: {
    en: { translation: en },
    kn: { translation: kn },
  },
  interpolation: { escapeValue: false },
});

export default i18n;
