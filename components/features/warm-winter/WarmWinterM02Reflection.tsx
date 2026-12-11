"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { Button, ButtonLink, CharacterCounter, Textarea } from "@/components/ui";
import {
  CHALLENGE_LIMITS,
  isValidShortAnswer,
  type ChallengeCompletionRecord,
} from "@/shared/contracts";

export function WarmWinterM02Reflection({
  initialCompletion,
  onSaveReflection,
}: {
  initialCompletion?: ChallengeCompletionRecord;
  onSaveReflection: (answer: string) => Promise<ChallengeCompletionRecord>;
}) {
  const { t } = useLanguage();
  const [answer, setAnswer] = useState(initialCompletion?.short_answer ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ChallengeCompletionRecord | null>(
    initialCompletion ?? null,
  );

  const valid = isValidShortAnswer(answer);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    setError(null);
    try {
      const saved = await onSaveReflection(answer.trim());
      setReceipt(saved);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t.ui.errorDescription,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 rounded-[var(--radius-card)] border border-border bg-surface-soft/60 p-4 sm:p-5">
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
        <Textarea
          id="m02-reflection-input"
          label={t.warmWinter.m02PromptLabel}
          rows={3}
          maxLength={CHALLENGE_LIMITS.answerMaxChars}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder={t.warmWinter.m02Placeholder}
          hint={t.warmWinter.m02Hint}
          counter={
            <CharacterCounter
              value={answer}
              max={CHALLENGE_LIMITS.answerMaxChars}
            />
          }
          error={error ?? undefined}
        />

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            variant="primary"
            loading={saving}
            disabled={!valid || saving}
          >
            {saving
              ? t.warmWinter.m02SubmittingButton
              : t.warmWinter.m02SubmitButton}
          </Button>
          <ButtonLink href="/challenge" variant="secondary">
            {t.warmWinter.m02ToChallengeCta}
          </ButtonLink>
        </div>
      </form>

      {receipt ? (
        <div
          role="status"
          aria-live="polite"
          data-testid="m02-receipt-card"
          className="wl-light-up space-y-2 rounded-[var(--radius-card)] border-2 border-success/50 bg-card p-4"
        >
          <div className="flex items-center gap-2 text-success">
            <CheckCircle2 className="size-5 shrink-0" aria-hidden="true" />
            <h3 className="font-heading text-base font-bold">
              {t.warmWinter.m02ReceiptTitle}
            </h3>
          </div>
          <p className="text-xs text-ink-muted">
            {t.warmWinter.m02ReceiptCodeLabel}:{" "}
            <code className="font-mono font-bold text-ink">
              {receipt.action_ref}
            </code>
          </p>
          {receipt.short_answer ? (
            <p className="rounded-[var(--radius-control)] border border-border bg-page p-2.5 text-sm text-ink">
              <span className="block text-[11px] font-semibold text-ink-muted">
                {t.warmWinter.m02ReceiptAnswerLabel}
              </span>
              {receipt.short_answer}
            </p>
          ) : null}
          <p className="text-xs text-ink-muted">
            {t.warmWinter.m02ReceiptInstruction}
          </p>
        </div>
      ) : null}
    </div>
  );
}
