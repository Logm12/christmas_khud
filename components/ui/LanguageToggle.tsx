"use client";

import { useLanguage } from "@/components/providers/LanguageProvider";

export function LanguageToggle() {
  const { locale, setLocale, t } = useLanguage();

  return (
    <div
      className="inline-flex items-center rounded-[var(--radius-control)] border border-border bg-page p-0.5 text-xs"
      role="group"
      aria-label={t.common.languageLabel}
    >
      <button
        type="button"
        onClick={() => setLocale("vi")}
        aria-pressed={locale === "vi"}
        className={`inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-[calc(var(--radius-control)-2px)] px-3 font-semibold transition-colors ${
          locale === "vi"
            ? "bg-primary text-on-primary"
            : "text-ink-muted hover:text-ink"
        }`}
      >
        {t.common.switchToVi}
      </button>
      <button
        type="button"
        onClick={() => setLocale("en")}
        aria-pressed={locale === "en"}
        className={`inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-[calc(var(--radius-control)-2px)] px-3 font-semibold transition-colors ${
          locale === "en"
            ? "bg-primary text-on-primary"
            : "text-ink-muted hover:text-ink"
        }`}
      >
        {t.common.switchToEn}
      </button>
    </div>
  );
}
