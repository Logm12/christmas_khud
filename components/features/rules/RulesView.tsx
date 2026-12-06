"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { GarlandDecor } from "@/components/effects/GarlandDecor";
import { Container } from "@/components/layout/Container";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { ButtonLink, Card } from "@/components/ui";

export function RulesView() {
  const { t } = useLanguage();

  return (
    <div className="wl-grid-paper flex flex-1 flex-col pb-12 sm:pb-16">
      <div className="overflow-hidden">
        <Container className="flex justify-center">
          <GarlandDecor className="w-full max-w-2xl" />
        </Container>
      </div>

      <Container className="space-y-6 pt-3 sm:space-y-8 sm:pt-5">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent underline-offset-4 hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>{t.rules.backHome}</span>
        </Link>

        {/* S06 Hi-Fi 2-column layout */}
        <div className="grid items-start gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-12">
          <div className="space-y-4">
            <h1 className="font-heading text-4xl font-black leading-tight text-ink sm:text-5xl">
              {t.rules.pageTitle}
            </h1>
            <div className="pt-2">
              <ButtonLink href="/" variant="secondary">
                {t.rules.returnHome}
              </ButtonLink>
            </div>
          </div>

          <div className="space-y-4">
            {t.rules.sections.map((section) => (
              <Card
                key={section.title}
                as="section"
                className="space-y-2 border border-border bg-page"
              >
                <h2 className="font-heading text-lg font-bold text-ink">
                  {section.title}
                </h2>
                <p className="text-sm leading-relaxed text-ink-muted">
                  {section.body}
                </p>
              </Card>
            ))}
          </div>
        </div>
      </Container>
    </div>
  );
}
