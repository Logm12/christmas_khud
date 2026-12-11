"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { GarlandDecor } from "@/components/effects/GarlandDecor";
import { useCampaignConfig } from "@/components/features/campaign/useCampaignConfig";
import { Container } from "@/components/layout/Container";
import { useLanguage } from "@/components/providers/LanguageProvider";
import {
  Button,
  Card,
  CharacterCounter,
  Checkbox,
  ErrorState,
  Input,
  Skeleton,
  Textarea,
} from "@/components/ui";
import {
  CHALLENGE_LIMITS,
  isValidMssvFormat,
  isValidShortAnswer,
  type MissionId,
} from "@/shared/contracts";
import { ChallengeStatusCard } from "./ChallengeStatusCard";
import { EvidenceSlotUploader } from "./EvidenceSlotUploader";
import { useChallengeDraft } from "./useChallengeDraft";

export function ChallengeSubmitView() {
  const { t } = useLanguage();
  const { config } = useCampaignConfig();
  const {
    draft,
    loading,
    error,
    refresh,
    uploadEvidence,
    removeEvidence,
    submitChallenge,
    recoverSubmission,
    endSession,
  } = useChallengeDraft();

  const [fullNameInput, setFullNameInput] = useState<string | null>(null);
  const [mssvInput, setMssvInput] = useState<string | null>(null);
  const [classNameInput, setClassNameInput] = useState<string | null>(null);
  const [m02AnswerInput, setM02AnswerInput] = useState<string | null>(null);
  const [m04ReasonInput, setM04ReasonInput] = useState<string | null>(null);
  const [consentInput, setConsentInput] = useState<boolean | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [recoverySecret, setRecoverySecret] = useState<string | null>(null);
  const [idemKey, setIdemKey] = useState<string | null>(null);

  const fullName = fullNameInput ?? draft?.student_profile?.full_name ?? "";
  const mssv = mssvInput ?? draft?.student_profile?.mssv ?? "";
  const className = classNameInput ?? draft?.student_profile?.class_name ?? "";
  const m02Answer =
    m02AnswerInput ?? draft?.completions.M02?.short_answer ?? "";
  const m04Reason =
    m04ReasonInput ?? draft?.completions.M04?.short_answer ?? "";
  const consent =
    consentInput ?? draft?.student_profile?.consent_accepted ?? false;

  const challengeEnabled = config?.challenge?.enabled ?? true;
  const isClosed = Boolean(
    config?.challenge?.close_at &&
      Date.parse(config.server_time) > Date.parse(config.challenge.close_at),
  );
  const isUnavailable = !challengeEnabled || isClosed;
  const m03Available = config?.challenge?.m03_available ?? true;
  const elective = m03Available
    ? (draft?.selected_elective ?? "M04")
    : "M04";
  const requiredMissions: MissionId[] = ["M01", "M02", elective];
  const isLocked =
    draft?.status === "SUBMITTED" ||
    draft?.status === "APPROVED" ||
    draft?.status === "REJECTED";

  const hasAll3Files = requiredMissions.every((m) =>
    Boolean(draft?.evidence_files[m]),
  );

  const canSubmit =
    !isLocked &&
    !submitting &&
    fullName.trim().length >= CHALLENGE_LIMITS.fullNameMinChars &&
    isValidMssvFormat(mssv) &&
    className.trim().length >= CHALLENGE_LIMITS.classNameMinChars &&
    isValidShortAnswer(m02Answer) &&
    (elective !== "M04" || isValidShortAnswer(m04Reason)) &&
    consent &&
    hasAll3Files;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setSubmitError(null);
    const activeIdemKey =
      idemKey ??
      (typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `wl-submit-${Date.now()}`);
    if (!idemKey) setIdemKey(activeIdemKey);
    try {
      const res = await submitChallenge(
        {
          full_name: fullName.trim(),
          mssv: mssv.trim(),
          class_name: className.trim(),
          consent_accepted: true,
          selected_elective: elective,
          m02_answer: m02Answer.trim(),
          ...(elective === "M04" ? { m04_reason: m04Reason.trim() } : {}),
        },
        activeIdemKey,
      );
      if (res.recovery_secret) {
        setRecoverySecret(res.recovery_secret);
      }
      setIdemKey(null);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : t.ui.errorDescription);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="wl-grid-paper flex flex-1 flex-col pb-12 sm:pb-16">
      <GarlandDecor />

      <Container className="max-w-3xl space-y-6 pt-4 sm:space-y-8 sm:pt-6">
        <Link
          href="/challenge"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent underline-offset-4 hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>{t.challenge.submit.backChallenge}</span>
        </Link>

        <header className="space-y-2">
          <h1 className="font-heading text-3xl font-black text-ink sm:text-5xl">
            {t.challenge.submit.pageTitle}
          </h1>
          <p className="text-sm leading-relaxed text-ink-muted sm:text-base">
            {t.challenge.submit.pageSubtitle}
          </p>
        </header>

        {isUnavailable ? (
          <Card className="space-y-3 border border-border bg-card text-center">
            <p className="text-sm font-semibold text-ink">
              {t.challenge.submit.closedBanner}
            </p>
          </Card>
        ) : loading ? (
          <Skeleton className="h-64 w-full rounded-[var(--radius-card)]" />
        ) : error || !draft ? (
          <ErrorState
            description={error ?? t.ui.errorDescription}
            onRetry={() => void refresh()}
          />
        ) : (
          <>
            <ChallengeStatusCard
              draft={draft}
              recoverySecret={recoverySecret}
              onRecover={async (code, secret) => {
                await recoverSubmission(code, secret);
              }}
              onEndSession={endSession}
            />

            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="space-y-6"
            >
              <Card className="space-y-4 border border-border">
                <h2 className="font-heading text-xl font-bold text-ink">
                  {t.challenge.submit.studentHeading}
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    id="student-full-name"
                    label={t.challenge.submit.fullNameLabel}
                    required
                    disabled={isLocked}
                    value={fullName}
                    onChange={(e) => setFullNameInput(e.target.value)}
                    placeholder={t.challenge.submit.fullNamePlaceholder}
                  />
                  <Input
                    id="student-mssv"
                    label={t.challenge.submit.mssvLabel}
                    required
                    disabled={isLocked}
                    value={mssv}
                    onChange={(e) => setMssvInput(e.target.value)}
                    placeholder={t.challenge.submit.mssvPlaceholder}
                  />
                </div>
                <Input
                  id="student-class"
                  label={t.challenge.submit.classLabel}
                  required
                  disabled={isLocked}
                  value={className}
                  onChange={(e) => setClassNameInput(e.target.value)}
                  placeholder={t.challenge.submit.classPlaceholder}
                />

                <Textarea
                  id="submit-m02-answer"
                  label={t.warmWinter.m02PromptLabel}
                  required
                  disabled={isLocked}
                  rows={3}
                  maxLength={CHALLENGE_LIMITS.answerMaxChars}
                  value={m02Answer}
                  onChange={(e) => setM02AnswerInput(e.target.value)}
                  placeholder={t.warmWinter.m02Placeholder}
                  counter={
                    <CharacterCounter
                      value={m02Answer}
                      max={CHALLENGE_LIMITS.answerMaxChars}
                    />
                  }
                />

                {elective === "M04" ? (
                  <Textarea
                    id="submit-m04-reason"
                    label={t.challenge.m04ReasonLabel}
                    required
                    disabled={isLocked}
                    rows={2}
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
                  />
                ) : null}
              </Card>

              <Card className="space-y-4 border border-border">
                <div className="space-y-1">
                  <h2 className="font-heading text-xl font-bold text-ink">
                    {t.challenge.submit.slotsHeading}
                  </h2>
                  <p className="text-xs text-ink-muted">
                    {t.challenge.submit.imageSizeHint}
                  </p>
                </div>

                <EvidenceSlotUploader
                  mission="M01"
                  label={t.challenge.submit.slotM01Label}
                  file={draft.evidence_files.M01}
                  disabled={isLocked}
                  onUpload={uploadEvidence}
                  onRemove={removeEvidence}
                />
                <EvidenceSlotUploader
                  mission="M02"
                  label={t.challenge.submit.slotM02Label}
                  file={draft.evidence_files.M02}
                  disabled={isLocked}
                  onUpload={uploadEvidence}
                  onRemove={removeEvidence}
                />
                <EvidenceSlotUploader
                  mission={elective}
                  label={
                    elective === "M03"
                      ? t.challenge.submit.slotM03Label
                      : t.challenge.submit.slotM04Label
                  }
                  file={draft.evidence_files[elective]}
                  disabled={isLocked}
                  onUpload={uploadEvidence}
                  onRemove={removeEvidence}
                />
              </Card>

              <Card className="space-y-3 border border-border bg-page">
                <h3 className="font-heading text-sm font-bold text-ink">
                  {t.challenge.submit.policyTitle}
                </h3>
                <p className="text-xs leading-relaxed text-ink-muted">
                  {t.challenge.submit.policyBody}
                </p>
                <Checkbox
                  id="challenge-consent"
                  label={t.challenge.submit.consentLabel}
                  checked={consent}
                  disabled={isLocked}
                  onChange={(e) => setConsentInput(e.target.checked)}
                />
              </Card>

              {submitError ? (
                <p role="alert" className="text-sm font-semibold text-error">
                  {submitError}
                </p>
              ) : null}

              {!isLocked ? (
                <Button
                  type="submit"
                  variant="primary"
                  loading={submitting}
                  disabled={!canSubmit}
                >
                  {submitting
                    ? t.challenge.submit.submittingButton
                    : draft.status === "NEEDS_REVISION"
                      ? t.challenge.submit.resubmitButton
                      : t.challenge.submit.submitButton}
                </Button>
              ) : null}
            </form>
          </>
        )}
      </Container>
    </div>
  );
}
