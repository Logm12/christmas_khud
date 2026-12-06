export type Locale = "vi" | "en";

export const DEFAULT_LOCALE: Locale = "vi";
export const LOCALE_STORAGE_KEY = "winter-lights-locale";

export interface Dictionary {
  meta: {
    title: string;
    description: string;
  };
  common: {
    brand: string;
    subtitle: string;
    languageLabel: string;
    switchToEn: string;
    switchToVi: string;
    statusReady: string;
  };
}
