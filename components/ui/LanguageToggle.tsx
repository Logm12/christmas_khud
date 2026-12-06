"use client";

import { useLanguage } from "@/components/providers/LanguageProvider";

export function LanguageToggle() {
  const { locale, setLocale, t } = useLanguage();

  return (
    <div
      className="inline-flex items-center rounded-md border border-neutral-300 bg-white p-0.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
      role="group"
      aria-label={t.common.languageLabel}
    >
      <button
        type="button"
        onClick={() => setLocale("vi")}
        aria-pressed={locale === "vi"}
        className={`rounded px-2.5 py-1 font-medium transition-colors ${
          locale === "vi"
            ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
            : "text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
        }`}
      >
        {t.common.switchToVi}
      </button>
      <button
        type="button"
        onClick={() => setLocale("en")}
        aria-pressed={locale === "en"}
        className={`rounded px-2.5 py-1 font-medium transition-colors ${
          locale === "en"
            ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
            : "text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
        }`}
      >
        {t.common.switchToEn}
      </button>
    </div>
  );
}
