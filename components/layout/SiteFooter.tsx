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
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <Link
              href="/christmas-tree"
              className="inline-flex min-h-11 items-center font-medium text-accent underline-offset-4 hover:underline"
            >
              {t.nav.christmasTree}
            </Link>
            <Link
              href="/gift-hunt"
              className="inline-flex min-h-11 items-center font-medium text-accent underline-offset-4 hover:underline"
            >
              {t.nav.giftHunt}
            </Link>
            <Link
              href="/rules"
              className="inline-flex min-h-11 items-center font-medium text-accent underline-offset-4 hover:underline"
            >
              {t.nav.rulesFull}
            </Link>
          </div>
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
