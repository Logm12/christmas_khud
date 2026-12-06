import type { Dictionary, Locale } from "./types";

export const dictionaries: Record<Locale, Dictionary> = {
  vi: {
    meta: {
      title: "VNU-IS Winter Lights 2026",
      description: "Không gian sự kiện VNU-IS Winter Lights 2026.",
    },
    common: {
      brand: "VNU-IS Winter Lights 2026",
      subtitle: "Nền tảng giao diện song ngữ đang sẵn sàng.",
      languageLabel: "Ngôn ngữ",
      switchToEn: "EN",
      switchToVi: "VI",
      statusReady: "Hệ thống nền tảng đã sẵn sàng.",
    },
  },
  en: {
    meta: {
      title: "VNU-IS Winter Lights 2026",
      description: "VNU-IS Winter Lights 2026 event platform.",
    },
    common: {
      brand: "VNU-IS Winter Lights 2026",
      subtitle: "Bilingual frontend foundation is ready.",
      languageLabel: "Language",
      switchToEn: "EN",
      switchToVi: "VI",
      statusReady: "Foundation is ready.",
    },
  },
};
