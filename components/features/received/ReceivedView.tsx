"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/layout/Container";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { ButtonLink, Card } from "@/components/ui";
import { ASSETS } from "@/lib/assets";
import {
  clearLastSubmissionReceipt,
  getLastSubmissionReceipt,
} from "@/lib/client/submission-receipt";
import type { CreateWishResponse } from "@/shared/contracts";

export function ReceivedView() {
  const { t } = useLanguage();
  const [receipt] = useState<CreateWishResponse | null>(() =>
    getLastSubmissionReceipt()
  );

  useEffect(() => {
    return () => {
      clearLastSubmissionReceipt();
    };
  }, []);

  if (!receipt) {
    return (
      <section className="flex flex-1 items-center py-12">
        <Container className="flex justify-center">
          <Card className="w-full max-w-lg space-y-5 border border-border bg-page text-center">
            <h1 className="font-heading text-2xl font-black text-ink sm:text-3xl">
              {t.received.directTitle}
            </h1>
            <p className="text-sm leading-relaxed text-ink-muted">
              {t.received.directBody}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <ButtonLink href="/send" variant="primary">
                {t.received.directCta}
              </ButtonLink>
              <ButtonLink href="/wall" variant="secondary">
                {t.received.viewWall}
              </ButtonLink>
            </div>
          </Card>
        </Container>
      </section>
    );
  }

  return (
    <section className="flex flex-1 items-center py-12">
      <Container className="flex justify-center">
        <div className="flex w-full max-w-xl flex-col items-center space-y-6 text-center">
          <Image
            src={ASSETS.illustrations.wishReceived.src}
            alt=""
            width={ASSETS.illustrations.wishReceived.width}
            height={ASSETS.illustrations.wishReceived.height}
            priority
            sizes="(max-width: 640px) 144px, 176px"
            className="wl-decor-lift h-auto w-36 max-w-full select-none object-contain sm:w-44"
          />

          <div className="space-y-2">
            <h1 className="font-heading text-3xl font-black text-ink sm:text-4xl">
              {t.received.title}
            </h1>
            <p className="text-sm font-semibold text-accent">
              {t.received.subtitle}
            </p>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-ink-muted">
              {t.received.body}
            </p>
          </div>

          <Card
            data-testid="m01-receipt-card"
            className="wl-light-up w-full space-y-2 border-2 border-success/50 bg-card text-left"
          >
            <p className="text-xs font-bold uppercase tracking-wide text-success">
              {t.received.receiptPendingStatus}
            </p>
            <p className="text-sm text-ink">
              {t.received.receiptRefLabel}:{" "}
              <code className="rounded bg-page px-2 py-0.5 font-mono font-bold text-ink">
                M01-{receipt.id.slice(0, 8).toUpperCase()}
              </code>
            </p>
            <p className="text-xs text-ink-muted">
              {t.received.receiptScreenshotHint}
            </p>
          </Card>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <ButtonLink href="/challenge" variant="primary">
              {t.received.challengeLink}
            </ButtonLink>
            <ButtonLink href="/wall" variant="secondary">
              {t.received.viewWall}
            </ButtonLink>
            <ButtonLink href="/send" variant="ghost">
              {t.received.sendAnother}
            </ButtonLink>
          </div>

          <Link
            href="/warm-winter"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-accent underline-offset-4 hover:underline"
          >
            {t.received.warmWinterLink}
          </Link>
        </div>
      </Container>
    </section>
  );
}
