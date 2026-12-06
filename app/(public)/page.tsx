"use client";

import { Container } from "@/components/layout/Container";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { Card } from "@/components/ui/Card";

export default function HomePage() {
  const { t } = useLanguage();

  return (
    <section className="wl-grid-paper flex flex-1 items-center py-12 sm:py-16">
      <Container className="flex justify-center">
        <Card className="w-full max-w-lg space-y-3 text-center">
          <h1 className="font-heading text-3xl font-black tracking-tight text-ink sm:text-4xl">
            {t.common.brand}
          </h1>
          <p className="text-sm leading-relaxed text-ink-muted">
            {t.common.subtitle}
          </p>
          <p className="text-xs font-semibold text-success">
            {t.common.statusReady}
          </p>
        </Card>
      </Container>
    </section>
  );
}
