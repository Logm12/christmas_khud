"use client";

import Image from "next/image";
import { GarlandDecor } from "@/components/effects/GarlandDecor";
import { Reveal } from "@/components/effects/Reveal";
import { useCampaignConfig } from "@/components/features/campaign/useCampaignConfig";
import { Container } from "@/components/layout/Container";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { ButtonLink, Card, Skeleton } from "@/components/ui";
import { ASSETS } from "@/lib/assets";

export function WarmWinterView() {
  const { t } = useLanguage();
  const { config, loading } = useCampaignConfig();
  const donation = config?.donation;

  return (
    <div className="wl-grid-paper flex flex-1 flex-col pb-12 sm:pb-16">
      <div className="overflow-hidden">
        <Container className="flex justify-center">
          <GarlandDecor className="w-full max-w-2xl" />
        </Container>
      </div>

      <Container className="max-w-3xl space-y-8 pt-4 sm:space-y-10 sm:pt-6">
        <header className="space-y-2 text-center">
          <h1 className="font-heading text-3xl font-black text-ink sm:text-5xl">
            {t.warmWinter.pageTitle}
          </h1>
        </header>

        {/* Scene 01 — Lời chúc */}
        <Reveal>
          <Card as="section" className="space-y-4 border border-border">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              {t.warmWinter.scene1Eyebrow}
            </p>
            <h2 className="font-heading text-2xl font-bold text-ink sm:text-3xl">
              {t.warmWinter.scene1Title}
            </h2>
            <div className="pt-1">
              <ButtonLink href="#scene-connection" variant="primary">
                {t.warmWinter.scene1Cta}
              </ButtonLink>
            </div>
          </Card>
        </Reveal>

        {/* Scene 02 — Kết nối */}
        <Reveal delay={0.05}>
          <Card
            id="scene-connection"
            as="section"
            className="grid items-center gap-6 border border-border bg-page sm:grid-cols-[1.2fr_0.8fr]"
          >
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                {t.warmWinter.scene2Eyebrow}
              </p>
              <h2 className="font-heading text-2xl font-bold text-ink">
                {t.warmWinter.scene2Title}
              </h2>
              <p className="text-sm leading-relaxed text-ink-muted">
                {t.warmWinter.scene2Body}
              </p>
            </div>
            <div className="flex justify-center">
              <Image
                src={ASSETS.illustrations.snowCatsGroup.src}
                alt=""
                width={ASSETS.illustrations.snowCatsGroup.width}
                height={ASSETS.illustrations.snowCatsGroup.height}
                sizes="(max-width: 640px) 60vw, 224px"
                className="wl-decor-lift h-auto w-52 max-w-full select-none object-contain"
              />
            </div>
          </Card>
        </Reveal>

        {/* Scene 03 — Mùa đông ấm */}
        <Reveal delay={0.05}>
          <Card as="section" className="space-y-3 border border-border">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              {t.warmWinter.scene3Eyebrow}
            </p>
            <h2 className="font-heading text-2xl font-bold text-ink">
              {t.warmWinter.scene3Title}
            </h2>
            <p className="text-sm leading-relaxed text-ink">
              {t.warmWinter.scene3Body}
            </p>
          </Card>
        </Reveal>

        {/* Scene 04 — Quyên góp (disabled by default; non-scannable QR placeholder) */}
        <Reveal delay={0.05}>
          <Card as="section" className="space-y-5 border border-border bg-page">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                {t.warmWinter.scene4Eyebrow}
              </p>
              <h2 className="font-heading text-2xl font-bold text-ink">
                {t.warmWinter.scene4Title}
              </h2>
            </div>

            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-44 w-44 rounded-[var(--radius-control)]" />
                <Skeleton className="h-4 w-64" />
              </div>
            ) : donation?.enabled && donation.qr_image_url ? (
              <div className="grid items-center gap-6 sm:grid-cols-[auto_1fr]">
                <Image
                  src={donation.qr_image_url}
                  alt={t.warmWinter.scene4Title}
                  width={180}
                  height={180}
                  unoptimized
                  className="size-44 rounded-[var(--radius-control)] border border-border bg-white object-contain p-2"
                />
                <dl className="space-y-2 text-sm">
                  {donation.recipient_unit ? (
                    <div>
                      <dt className="text-xs font-semibold text-ink-muted">
                        {t.warmWinter.recipientUnitLabel}
                      </dt>
                      <dd className="font-medium text-ink">
                        {donation.recipient_unit}
                      </dd>
                    </div>
                  ) : null}
                  {donation.account_holder ? (
                    <div>
                      <dt className="text-xs font-semibold text-ink-muted">
                        {t.warmWinter.accountHolderLabel}
                      </dt>
                      <dd className="font-medium text-ink">
                        {donation.account_holder}
                      </dd>
                    </div>
                  ) : null}
                  {donation.transfer_note ? (
                    <div>
                      <dt className="text-xs font-semibold text-ink-muted">
                        {t.warmWinter.transferNoteLabel}
                      </dt>
                      <dd className="font-medium text-ink">
                        {donation.transfer_note}
                      </dd>
                    </div>
                  ) : null}
                  {donation.official_source_url ? (
                    <div>
                      <a
                        href={donation.official_source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-accent underline underline-offset-4"
                      >
                        {t.warmWinter.officialSourceLabel}
                      </a>
                    </div>
                  ) : null}
                </dl>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-4 rounded-[var(--radius-card)] border border-dashed border-border bg-card/50 p-6 text-center">
                <div
                  aria-label={t.warmWinter.qrPlaceholderBadge}
                  className="flex size-44 flex-col items-center justify-center gap-2 rounded-[var(--radius-control)] border-2 border-dashed border-accent/60 bg-page p-4 text-center select-none"
                >
                  <span className="rounded bg-card px-2 py-1 text-[11px] font-bold tracking-wide text-accent">
                    {t.warmWinter.qrPlaceholderBadge}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {t.warmWinter.qrPlaceholderCaption}
                  </span>
                </div>
                <p className="max-w-md text-sm font-medium text-ink">
                  {t.warmWinter.donationPendingNotice}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <ButtonLink href="/wall" variant="primary">
                {t.warmWinter.backToWall}
              </ButtonLink>
              <ButtonLink href="/" variant="secondary">
                {t.warmWinter.backToHome}
              </ButtonLink>
            </div>
          </Card>
        </Reveal>
      </Container>
    </div>
  );
}
