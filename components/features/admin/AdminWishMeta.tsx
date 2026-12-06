"use client";

import { useLanguage } from "@/components/providers/LanguageProvider";
import type { AdminWishItem } from "@/shared/contracts";

export function AdminWishMeta({ wish }: { wish: AdminWishItem }) {
  const { t } = useLanguage();

  return (
    <div className="space-y-1 rounded-[var(--radius-control)] border border-border/80 bg-page/70 p-3 text-xs text-ink">
      <p>
        <span className="font-semibold">{t.admin.senderLabel}:</span>{" "}
        {wish.sender_nickname} ({wish.sender_real_name}) ·{" "}
        <span className="text-ink-muted">
          {wish.sender_consent_reveal
            ? t.admin.senderConsentYes
            : t.admin.senderConsentNo}
        </span>
      </p>
      <p>
        <span className="font-semibold">{t.admin.recipientLabel}:</span>{" "}
        {wish.recipient_nickname} ({wish.recipient_real_name}) ·{" "}
        <span className="text-ink-muted">
          {wish.has_recipient_email
            ? t.admin.emailProvided
            : t.admin.emailNotProvided}
        </span>
      </p>
      <p>
        <span className="inline-flex items-center rounded bg-card-strong/70 px-2 py-0.5 font-semibold text-ink">
          {t.admin.consentLabels[wish.recipient_consent_status]}
        </span>
      </p>
    </div>
  );
}
