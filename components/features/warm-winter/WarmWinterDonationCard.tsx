"use client";

import { useState } from "react";
import Image from "next/image";
import { Check, Copy, Download, ExternalLink } from "lucide-react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { Button, ButtonLink, Skeleton } from "@/components/ui";
import { ASSETS } from "@/lib/assets";
import type { DonationConfig, VerifiedDonationDetails } from "@/shared/contracts";

async function copyTextSafe(value: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fallback below
  }
  return false;
}

export function WarmWinterDonationCard({
  loading,
  donation,
  details,
}: {
  loading: boolean;
  donation?: DonationConfig;
  details?: VerifiedDonationDetails;
}) {
  const { t } = useLanguage();
  const [copiedField, setCopiedField] = useState<"account" | "note" | null>(
    null,
  );
  const [copyError, setCopyError] = useState(false);

  const handleCopy = async (field: "account" | "note", value: string) => {
    setCopyError(false);
    const ok = await copyTextSafe(value);
    if (ok) {
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2500);
    } else {
      setCopyError(true);
    }
  };

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-44 w-44 rounded-[var(--radius-control)]" />
        <Skeleton className="h-4 w-64" />
      </div>
    );
  }

  if (!donation?.enabled || !donation.qr_image_url) {
    return (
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
    );
  }

  const qrSrc = donation.qr_image_url || ASSETS.illustrations.warmWinterQr.src;
  const accountNumber = details?.account_number ?? "";
  const bankName = details?.bank_name ?? "";
  const transferNote = donation.transfer_note ?? "";

  return (
    <div className="space-y-5">
      <div className="flex flex-col items-center gap-5">
        <div className="flex flex-col items-center gap-3">
          <div className="rounded-[var(--radius-card)] border-2 border-accent/30 bg-white p-3 shadow-[var(--shadow-card)]">
            <Image
              src={qrSrc}
              alt={t.warmWinter.qrAlt}
              width={220}
              height={220}
              unoptimized
              className="size-52 rounded-[var(--radius-control)] object-contain"
            />
          </div>
          <a
            href={qrSrc}
            download="vnuis-warm-winter-2026-qr.png"
            className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] border border-border bg-page px-4 py-2 text-xs font-semibold text-accent transition-colors hover:bg-card"
          >
            <Download className="size-4" aria-hidden="true" />
            <span>{t.warmWinter.saveQrButton}</span>
          </a>
          <p className="max-w-[240px] text-center text-[11px] text-ink-muted">
            {t.warmWinter.saveQrFallbackHint}
          </p>
        </div>

        <dl className="w-full min-w-0 space-y-3 rounded-[var(--radius-card)] border border-border bg-card p-4 text-sm sm:p-5">
          {donation.recipient_unit ? (
            <div>
              <dt className="text-xs font-semibold text-ink-muted">
                {t.warmWinter.recipientUnitLabel}
              </dt>
              <dd className="font-semibold text-ink">
                {donation.recipient_unit}
              </dd>
            </div>
          ) : null}

          {bankName ? (
            <div>
              <dt className="text-xs font-semibold text-ink-muted">
                {t.warmWinter.bankNameLabel}
              </dt>
              <dd className="font-semibold text-ink">{bankName}</dd>
            </div>
          ) : null}

          {accountNumber ? (
            <div>
              <dt className="text-xs font-semibold text-ink-muted">
                {t.warmWinter.accountNumberLabel}
              </dt>
              <dd className="mt-1 flex flex-wrap items-center gap-2">
                <code className="rounded-[var(--radius-control)] border border-border bg-card px-2.5 py-1 font-mono text-sm font-bold text-ink select-all">
                  {accountNumber}
                </code>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => void handleCopy("account", accountNumber)}
                >
                  {copiedField === "account" ? (
                    <>
                      <Check className="size-3.5" aria-hidden="true" />
                      <span>{t.warmWinter.copiedSuccess}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="size-3.5" aria-hidden="true" />
                      <span>{t.warmWinter.copyAccountButton}</span>
                    </>
                  )}
                </Button>
              </dd>
            </div>
          ) : null}

          {donation.account_holder ? (
            <div>
              <dt className="text-xs font-semibold text-ink-muted">
                {t.warmWinter.accountHolderLabel}
              </dt>
              <dd className="font-semibold text-ink">
                {donation.account_holder}
              </dd>
            </div>
          ) : null}

          {transferNote ? (
            <div>
              <dt className="text-xs font-semibold text-ink-muted">
                {t.warmWinter.transferNoteLabel}
              </dt>
              <dd className="mt-1 space-y-2">
                <p className="rounded-[var(--radius-control)] border border-border bg-card px-3 py-2 font-mono text-xs font-semibold text-primary select-all break-words [overflow-wrap:anywhere]">
                  {transferNote}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => void handleCopy("note", transferNote)}
                >
                  {copiedField === "note" ? (
                    <>
                      <Check className="size-3.5" aria-hidden="true" />
                      <span>{t.warmWinter.copiedSuccess}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="size-3.5" aria-hidden="true" />
                      <span>{t.warmWinter.copyNoteButton}</span>
                    </>
                  )}
                </Button>
              </dd>
            </div>
          ) : null}

          {copyError ? (
            <p role="alert" className="text-xs font-medium text-error">
              {t.warmWinter.copyFailed}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1 text-xs">
            {donation.official_source_url ? (
              <a
                href={donation.official_source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 items-center gap-1 font-semibold text-accent underline underline-offset-4"
              >
                <span>{t.warmWinter.officialSourceLabel}</span>
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
            ) : null}
            {details?.official_email ? (
              <a
                href={`mailto:${details.official_email}`}
                className="inline-flex min-h-9 items-center font-semibold text-accent underline underline-offset-4"
              >
                {details.official_email}
              </a>
            ) : null}
            {details?.official_facebook_url ? (
              <a
                href={details.official_facebook_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 items-center gap-1 font-semibold text-accent underline underline-offset-4"
              >
                <span>{t.warmWinter.officialFacebookLabel}</span>
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
            ) : null}
          </div>

          {details?.verified_provenance ? (
            <p className="text-[11px] text-ink-muted">
              {t.warmWinter.provenanceLabel}: {details.verified_provenance}
            </p>
          ) : null}
        </dl>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-border/70 pt-4">
        <ButtonLink href="/challenge" variant="primary">
          {t.warmWinter.skipToChallenge}
        </ButtonLink>
      </div>
    </div>
  );
}
