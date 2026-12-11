"use client";

import { useState } from "react";
import { CheckCircle2, KeyRound, LogOut, ShieldAlert } from "lucide-react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { Button, Card, Input } from "@/components/ui";
import type { ChallengeDraftState } from "@/shared/contracts";

export function ChallengeStatusCard({
  draft,
  recoverySecret,
  onRecover,
  onEndSession,
}: {
  draft: ChallengeDraftState;
  recoverySecret: string | null;
  onRecover: (receiptCode: string, recoverySecret: string) => Promise<void>;
  onEndSession: () => Promise<void>;
}) {
  const { t } = useLanguage();
  const [recCode, setRecCode] = useState("");
  const [recSecret, setRecSecret] = useState("");
  const [recovering, setRecovering] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);

  const handleRecoverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recCode.trim() || !recSecret.trim() || recovering) return;
    setRecovering(true);
    setRecError(null);
    try {
      await onRecover(recCode.trim(), recSecret.trim());
      setRecCode("");
      setRecSecret("");
    } catch (err) {
      setRecError(err instanceof Error ? err.message : t.ui.errorDescription);
    } finally {
      setRecovering(false);
    }
  };

  return (
    <div className="space-y-4">
      {draft.receipt_code ? (
        <Card
          data-testid="submission-receipt-card"
          className="wl-light-up space-y-3 border-2 border-success/50 bg-card"
        >
          <div className="flex items-center gap-2 text-success">
            <CheckCircle2 className="size-5 shrink-0" aria-hidden="true" />
            <h2 className="font-heading text-xl font-bold">
              {draft.status === "APPROVED"
                ? t.challenge.submit.approvedBannerTitle
                : draft.status === "NEEDS_REVISION"
                  ? t.challenge.submit.revisionBannerTitle
                  : draft.status === "REJECTED"
                    ? t.challenge.submit.rejectedBannerTitle
                    : t.challenge.submit.receiptTitle}
            </h2>
          </div>

          <p className="text-sm text-ink">
            {t.challenge.submit.receiptCodeLabel}:{" "}
            <code className="rounded bg-page px-2 py-0.5 font-mono font-bold text-ink select-all">
              {draft.receipt_code}
            </code>
          </p>
          <p className="text-xs font-semibold text-ink-muted">
            {t.challenge.submit.receiptStatusSubmitted} ({draft.status} · v
            {draft.version})
          </p>

          {draft.review_note ? (
            <div className="flex items-start gap-2 rounded-[var(--radius-control)] border border-border bg-page p-3 text-sm text-ink">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
              <p>{draft.review_note}</p>
            </div>
          ) : null}
        </Card>
      ) : null}

      {recoverySecret ? (
        <Card
          data-testid="recovery-secret-card"
          className="space-y-2 border border-accent/50 bg-surface-soft/75"
        >
          <div className="flex items-center gap-2 text-accent">
            <KeyRound className="size-4 shrink-0" aria-hidden="true" />
            <h3 className="font-heading text-sm font-bold">
              {t.challenge.submit.recoveryTitle}
            </h3>
          </div>
          <p className="text-xs text-ink-muted">
            {t.challenge.submit.recoveryHint}
          </p>
          <p className="text-xs font-semibold text-ink">
            {t.challenge.submit.recoverySecretLabel}:{" "}
            <code className="rounded bg-page px-2 py-0.5 font-mono font-bold select-all">
              {recoverySecret}
            </code>
          </p>
        </Card>
      ) : null}

      <Card className="space-y-4 border border-border bg-page">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-heading text-base font-bold text-ink">
            {t.challenge.submit.recoverHeading}
          </h3>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => void onEndSession()}
          >
            <LogOut className="size-3.5" aria-hidden="true" />
            <span>{t.challenge.submit.endSessionButton}</span>
          </Button>
        </div>

        <form
          onSubmit={(e) => void handleRecoverSubmit(e)}
          className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        >
          <Input
            id="recover-receipt-code"
            label={t.challenge.submit.receiptCodeLabel}
            value={recCode}
            onChange={(e) => setRecCode(e.target.value)}
            placeholder="WL26-XXXX-XXXX"
          />
          <Input
            id="recover-secret"
            label={t.challenge.submit.recoverySecretLabel}
            value={recSecret}
            onChange={(e) => setRecSecret(e.target.value)}
            placeholder="WLR-..."
          />
          <Button
            type="submit"
            size="sm"
            variant="secondary"
            loading={recovering}
            disabled={!recCode.trim() || !recSecret.trim() || recovering}
          >
            {t.challenge.submit.recoverSubmitButton}
          </Button>
        </form>
        {recError ? (
          <p role="alert" className="text-xs font-semibold text-error">
            {recError}
          </p>
        ) : null}
      </Card>
    </div>
  );
}
