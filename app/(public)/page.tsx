"use client";

import { useLanguage } from "@/components/providers/LanguageProvider";
import { LanguageToggle } from "@/components/ui/LanguageToggle";

export default function HomePage() {
  const { t } = useLanguage();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-neutral-50 px-6 py-12 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-50">
      <div className="w-full max-w-md space-y-6 rounded-xl border border-neutral-200 bg-white p-8 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-xl font-semibold tracking-tight">
            {t.common.brand}
          </h1>
          <LanguageToggle />
        </div>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          {t.common.subtitle}
        </p>
        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
          {t.common.statusReady}
        </p>
      </div>
    </main>
  );
}
