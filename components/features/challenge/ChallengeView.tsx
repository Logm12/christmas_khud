"use client";

import { useState } from "react";
import { CheckCircle2, Circle, Heart, Sparkles, Trees } from "lucide-react";
import { GarlandDecor } from "@/components/effects/GarlandDecor";
import { useCampaignConfig } from "@/components/features/campaign/useCampaignConfig";
import { Container } from "@/components/layout/Container";
import { useLanguage } from "@/components/providers/LanguageProvider";
import {
  Button,
  ButtonLink,
  Card,
  CharacterCounter,
  ErrorState,
  Input,
  Skeleton,
  Textarea,
} from "@/components/ui";
import {
  CHALLENGE_LIMITS,
  computeChallengeProgress,
  isValidShortAnswer,
} from "@/shared/contracts";
import { useChallengeDraft } from "./useChallengeDraft";

export function ChallengeView() {
  const { t } = useLanguage();
  const { config } = useCampaignConfig();
  const { draft, loading, error, refresh, setElective, recordCompletion } =
    useChallengeDraft();

  const challengeEnabled = config?.challenge?.enabled ?? true;
  const isClosed = Boolean(
    config?.challenge?.close_at &&
      Date.parse(config.server_time) > Date.parse(config.challenge.close_at),
  );
  const isUnavailable = !challengeEnabled || isClosed;
  const canShowProgress = !loading && !error && Boolean(draft) && !isUnavailable;

  const m03Available = config?.challenge?.m03_available ?? true;
  const effectiveElective = m03Available
    ? (draft?.selected_elective ?? "M04")
    : "M04";

  const [wishRefInput, setWishRefInput] = useState<string | null>(null);
  const [m04ReasonInput, setM04ReasonInput] = useState<string | null>(null);
  const [savingM04, setSavingM04] = useState(false);
  const [m04Error, setM04Error] = useState<string | null>(null);

  const wishRef = wishRefInput ?? draft?.completions.M04?.action_ref ?? "";
  const m04Reason =
    m04ReasonInput ?? draft?.completions.M04?.short_answer ?? "";

  const progress = draft
    ? computeChallengeProgress({
        selected_elective: effectiveElective,
        completions: draft.completions,
      })
    : { completedCount: 0, totalRequired: 3, readyForEvidence: false };

  const handleSaveM04 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidShortAnswer(m04Reason) || savingM04) return;
    setSavingM04(true);
    setM04Error(null);
    try {
      await recordCompletion({
        mission: "M04",
        action_ref: wishRef.trim() || "WALL-LIKED-WISH",
        short_answer: m04Reason.trim(),
      });
    } catch (err) {
      setM04Error(err instanceof Error ? err.message : t.ui.errorDescription);
    } finally {
      setSavingM04(false);
    }
  };

  return (
    <div className="wl-grid-paper flex flex-1 flex-col pb-12 sm:pb-16">
      <GarlandDecor />

      <Container className="max-w-3xl space-y-6 pt-4 sm:space-y-8 sm:pt-6">
        <header className="space-y-3 text-center">
          <h1 className="font-heading text-3xl font-black text-ink sm:text-5xl">
            {t.challenge.pageTitle}
          </h1>
          <p className="mx-auto max-w-2xl text-sm leading-relaxed text-ink-muted sm:text-base">
            {t.challenge.pageSubtitle}
          </p>
        </header>

        {/* 10-second rule summary + real /3 progress */}
        <Card className="space-y-4 border border-border bg-page">
          <p className="text-sm font-medium leading-relaxed text-ink">
            {t.challenge.summaryRule}
          </p>

          {canShowProgress ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-border bg-card px-4 py-3">
              <span className="text-sm font-bold text-ink">
                {t.challenge.progressLabel}: {progress.completedCount} /{" "}
                {progress.totalRequired}
              </span>
              <ButtonLink href="/challenge/submit" variant="primary" size="sm">
                {t.challenge.goToSubmitCta}
              </ButtonLink>
            </div>
          ) : null}

          <p className="text-xs leading-relaxed text-ink-muted">
            {t.challenge.m05OptionalNote}
          </p>
        </Card>

        {isUnavailable ? (
          <Card className="space-y-3 border border-border bg-card text-center">
            <p className="text-sm font-semibold text-ink">
              {t.challenge.submit.closedBanner}
            </p>
            <div>
              <ButtonLink href="/" variant="secondary" size="sm">
                {t.challenge.backHome}
              </ButtonLink>
            </div>
          </Card>
        ) : loading ? (
          <div className="space-y-4">
            <Skeleton className="h-32 w-full rounded-[var(--radius-card)]" />
            <Skeleton className="h-32 w-full rounded-[var(--radius-card)]" />
          </div>
        ) : error ? (
          <ErrorState description={error} onRetry={() => void refresh()} />
        ) : !draft ? (
          <ErrorState
            description={t.ui.errorDescription}
            onRetry={() => void refresh()}
          />
        ) : (
          <div className="space-y-5">
            {/* M01 */}
            <Card className="space-y-3 border border-border">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-heading text-xl font-bold text-ink">
                  {t.challenge.m01Title}
                </h2>
                <StatusBadge
                  done={Boolean(draft?.completions.M01)}
                  doneLabel={t.challenge.completedBadge}
                  pendingLabel={t.challenge.pendingBadge}
                />
              </div>
              <p className="text-sm text-ink-muted">{t.challenge.m01Body}</p>
              <ButtonLink href="/send" variant="secondary" size="sm">
                {t.challenge.m01Cta}
              </ButtonLink>
            </Card>

            {/* M02 */}
            <Card className="space-y-3 border border-border">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-heading text-xl font-bold text-ink">
                  {t.challenge.m02Title}
                </h2>
                <StatusBadge
                  done={Boolean(draft?.completions.M02)}
                  doneLabel={t.challenge.completedBadge}
                  pendingLabel={t.challenge.pendingBadge}
                />
              </div>
              <p className="text-sm text-ink-muted">{t.challenge.m02Body}</p>
              <ButtonLink href="/warm-winter#scene-5" variant="secondary" size="sm">
                {t.challenge.m02Cta}
              </ButtonLink>
            </Card>

            {/* Elective Selector: M03 or M04 */}
            <Card className="space-y-4 border border-border bg-page">
              <h2 className="font-heading text-lg font-bold text-ink">
                {t.challenge.electiveHeading}
              </h2>
              <div
                role="radiogroup"
                aria-label={t.challenge.electiveHeading}
                className="grid gap-3 sm:grid-cols-2"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={effectiveElective === "M03"}
                  disabled={!m03Available}
                  onClick={() => void setElective("M03")}
                  className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border px-4 py-2.5 text-left text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                    effectiveElective === "M03"
                      ? "border-primary bg-primary text-on-primary"
                      : "border-border bg-card text-ink hover:border-accent"
                  }`}
                >
                  <Trees className="size-4 shrink-0" aria-hidden="true" />
                  <span>{t.challenge.electiveM03Label}</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={effectiveElective === "M04"}
                  onClick={() => void setElective("M04")}
                  className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border px-4 py-2.5 text-left text-sm font-semibold transition-colors ${
                    effectiveElective === "M04"
                      ? "border-primary bg-primary text-on-primary"
                      : "border-border bg-card text-ink hover:border-accent"
                  }`}
                >
                  <Heart className="size-4 shrink-0" aria-hidden="true" />
                  <span>{t.challenge.electiveM04Label}</span>
                </button>
              </div>

              {!m03Available ? (
                <p className="text-xs font-medium text-ink-muted">
                  {t.challenge.m03UnavailableNote}
                </p>
              ) : null}

              {effectiveElective === "M03" && m03Available ? (
                <div className="space-y-3 rounded-[var(--radius-control)] border border-border bg-card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-heading text-lg font-bold text-ink">
                      {t.challenge.m03Title}
                    </h3>
                    <StatusBadge
                      done={Boolean(draft?.completions.M03)}
                      doneLabel={t.challenge.completedBadge}
                      pendingLabel={t.challenge.pendingBadge}
                    />
                  </div>
                  <p className="text-sm text-ink-muted">{t.challenge.m03Body}</p>
                  <ButtonLink href="/christmas-tree" variant="secondary" size="sm">
                    {t.challenge.m03Cta}
                  </ButtonLink>
                </div>
              ) : (
                <div className="space-y-4 rounded-[var(--radius-control)] border border-border bg-card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-heading text-lg font-bold text-ink">
                      {t.challenge.m04Title}
                    </h3>
                    <StatusBadge
                      done={Boolean(draft?.completions.M04)}
                      doneLabel={t.challenge.completedBadge}
                      pendingLabel={t.challenge.pendingBadge}
                    />
                  </div>
                  <p className="text-sm text-ink-muted">{t.challenge.m04Body}</p>
                  <ButtonLink href="/wall" variant="secondary" size="sm">
                    {t.challenge.m04WallLink}
                  </ButtonLink>

                  <form
                    onSubmit={(e) => void handleSaveM04(e)}
                    className="space-y-3 border-t border-border/70 pt-3"
                  >
                    <Input
                      id="m04-wish-ref"
                      label={t.challenge.m04WishRefLabel}
                      value={wishRef}
                      onChange={(e) => setWishRefInput(e.target.value)}
                      placeholder={t.challenge.m04WishRefPlaceholder}
                    />
                    <Textarea
                      id="m04-reason"
                      label={t.challenge.m04ReasonLabel}
                      rows={3}
                      maxLength={CHALLENGE_LIMITS.answerMaxChars}
                      value={m04Reason}
                      onChange={(e) => setM04ReasonInput(e.target.value)}
                      placeholder={t.challenge.m04ReasonPlaceholder}
                      counter={
                        <CharacterCounter
                          value={m04Reason}
                          max={CHALLENGE_LIMITS.answerMaxChars}
                        />
                      }
                      error={m04Error ?? undefined}
                    />
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      loading={savingM04}
                      disabled={!isValidShortAnswer(m04Reason) || savingM04}
                    >
                      {t.challenge.m04SaveButton}
                    </Button>
                  </form>
                </div>
              )}
            </Card>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <ButtonLink href="/" variant="ghost">
            {t.challenge.backHome}
          </ButtonLink>
          {canShowProgress ? (
            <ButtonLink href="/challenge/submit" variant="primary">
              <Sparkles className="size-4" aria-hidden="true" />
              <span>{t.challenge.goToSubmitCta}</span>
            </ButtonLink>
          ) : null}
        </div>
      </Container>
    </div>
  );
}

function StatusBadge({
  done,
  doneLabel,
  pendingLabel,
}: {
  done: boolean;
  doneLabel: string;
  pendingLabel: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${
        done
          ? "border-success/40 bg-success/10 text-success"
          : "border-border bg-surface-soft text-ink-muted"
      }`}
    >
      {done ? (
        <CheckCircle2 className="size-3.5" aria-hidden="true" />
      ) : (
        <Circle className="size-3.5" aria-hidden="true" />
      )}
      <span>{done ? doneLabel : pendingLabel}</span>
    </span>
  );
}
