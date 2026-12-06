"use client";

import Link from "next/link";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { Container } from "./Container";

export function SiteFooter() {
  const { t } = useLanguage();

  return (
    <footer className="border-t border-border bg-header/60 py-8 text-sm text-ink">
      <Container className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="font-heading text-base font-bold text-ink">
            {t.footer.tagline}
          </p>
          <p className="text-xs text-ink-muted">
            {t.footer.organizer} · 2026
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:items-end">
          <Link
            href="/rules"
            className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 hover:underline"
          >
            {t.nav.rulesFull}
          </Link>
          <p className="text-xs text-ink-muted">
            {t.footer.credits}{" "}
            <a
              href="https://www.flaticon.com"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-ink"
            >
              Flaticon
            </a>
          </p>
        </div>
      </Container>
    </footer>
  );
}
