"use client";

import Image from "next/image";
import Link from "next/link";
import { GarlandDecor } from "@/components/effects/GarlandDecor";
import { Reveal } from "@/components/effects/Reveal";
import { useCampaignConfig } from "@/components/features/campaign/useCampaignConfig";
import { Container } from "@/components/layout/Container";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { ButtonLink, Card } from "@/components/ui";
import { ASSETS } from "@/lib/assets";
import { CountdownTimer } from "./CountdownTimer";

export function HomeView() {
  const { t } = useLanguage();
  const campaign = useCampaignConfig();

  return (
    <div className="wl-grid-paper flex flex-1 flex-col">
      <GarlandDecor />

      <section className="py-3 sm:py-6 lg:py-8">
        <Container className="space-y-6 lg:space-y-8">
          {/* Hero — aligned with Hi-Fi S01 (p.36 desktop & p.10 mobile) */}
          <div className="grid items-center gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10">
            <div className="space-y-6 text-center lg:text-left">
              <div className="space-y-4">
                <h1 className="font-heading text-4xl font-black leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-6xl">
                  {t.home.heroTitle}
                </h1>
                <p className="mx-auto max-w-md text-base leading-relaxed text-ink-muted lg:mx-0 lg:text-lg">
                  {t.home.heroSubtitle}
                </p>
              </div>

              <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
                <ButtonLink href="/send" variant="primary">
                  {t.home.primaryCta}
                </ButtonLink>
                <ButtonLink href="/wall" variant="secondary">
                  {t.home.secondaryCta}
                </ButtonLink>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm lg:justify-start">
                <Link
                  href="/warm-winter"
                  className="inline-flex min-h-11 items-center font-semibold text-accent underline-offset-4 hover:underline"
                >
                  {t.home.warmWinterLink}
                </Link>
                <Link
                  href="/rules"
                  className="inline-flex min-h-11 items-center font-semibold text-ink underline-offset-4 hover:text-accent hover:underline"
                >
                  {t.home.rulesLink}
                </Link>
              </div>
            </div>

            <div className="flex justify-center">
              <Image
                src={ASSETS.illustrations.postboxLetter.src}
                alt=""
                width={ASSETS.illustrations.postboxLetter.width}
                height={ASSETS.illustrations.postboxLetter.height}
                priority
                sizes="(max-width: 640px) 256px, (max-width: 1024px) 320px, 384px"
                className="wl-decor-lift h-auto w-64 max-w-full select-none object-contain sm:w-80 lg:w-96"
              />
            </div>
          </div>

          {/* Server-synced countdown */}
          <CountdownTimer campaign={campaign} />

          {/* Compact Christmas Activities */}
          <Reveal>
            <section aria-labelledby="home-activities-heading" className="space-y-3">
              <h2
                id="home-activities-heading"
                className="font-heading text-xl font-bold text-ink sm:text-2xl"
              >
                {t.home.activitiesTitle}
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                <Card className="flex flex-col justify-between gap-4 border border-border">
                  <div className="space-y-1.5">
                    <h3 className="font-heading text-lg font-bold text-ink">
                      {t.home.treeCardTitle}
                    </h3>
                    <p className="text-sm text-ink-muted">
                      {t.home.treeCardBody}
                    </p>
                  </div>
                  <div>
                    <ButtonLink href="/christmas-tree" variant="secondary">
                      {t.home.treeCardCta}
                    </ButtonLink>
                  </div>
                </Card>

                <Card className="flex flex-col justify-between gap-4 border border-border bg-surface-soft/75">
                  <div className="space-y-1.5">
                    <h3 className="font-heading text-lg font-bold text-ink">
                      {t.home.huntCardTitle}
                    </h3>
                    <p className="text-sm text-ink-muted">
                      {t.home.huntCardBody}
                    </p>
                  </div>
                  <div>
                    <ButtonLink href="/gift-hunt" variant="primary">
                      {t.home.huntCardCta}
                    </ButtonLink>
                  </div>
                </Card>
              </div>
            </section>
          </Reveal>

          {/* Warm Winter story entry */}
          <Reveal>
            <Card className="flex flex-col items-start justify-between gap-4 border border-border bg-page sm:flex-row sm:items-center">
              <div className="space-y-1">
                <h2 className="font-heading text-xl font-bold text-ink">
                  {t.home.storyStripTitle}
                </h2>
                <p className="text-sm text-ink-muted">
                  {t.home.storyStripBody}
                </p>
              </div>
              <ButtonLink href="/warm-winter" variant="secondary">
                {t.home.storyStripCta}
              </ButtonLink>
            </Card>
          </Reveal>

          {/* Winter Lights Challenge entry */}
          <Card className="flex flex-col items-start justify-between gap-4 border border-border bg-surface-soft/75 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <h2 className="font-heading text-xl font-bold text-ink">
                {t.home.challengeStripTitle}
              </h2>
              <p className="text-sm text-ink-muted">
                {t.home.challengeStripBody}
              </p>
            </div>
            <ButtonLink href="/challenge" variant="primary" className="shrink-0">
              {t.home.challengeStripCta}
            </ButtonLink>
          </Card>
        </Container>
      </section>
    </div>
  );
}
