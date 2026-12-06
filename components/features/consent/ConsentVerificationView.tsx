"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Container } from "@/components/layout/Container";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { Button, ButtonLink, Card, Skeleton } from "@/components/ui";
import { apiClient } from "@/lib/client";
import {
  ApiError,
  getLocalizedApiErrorMessage,
  type RecipientConsentDecision,
  type RecipientConsentLookupResponse,
} from "@/shared/contracts";

type ConsentState =
  | { kind: "loading" }
  | { kind: "invalid" }
  | { kind: "loaded"; data: RecipientConsentLookupResponse };

export function ConsentVerificationView() {
  const searchParams = useSearchParams();
  const { locale, t } = useLanguage();
  const token = searchParams.get("token")?.trim() ?? "";

  const [state, setState] = useState<ConsentState>(() =>
    token ? { kind: "loading" } : { kind: "invalid" }
  );
  const [submitting, setSubmitting] =
    useState<RecipientConsentDecision | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      return;
    }

    const controller = new AbortController();

    void apiClient
      .getRecipientConsent(token, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ kind: "loaded", data });
          setSubmitError(null);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.isAborted) return;
        setState({ kind: "invalid" });
      });

    return () => {
      controller.abort();
    };
  }, [token]);

  const handleDecision = async (decision: RecipientConsentDecision) => {
    if (!token || submitting || state.kind !== "loaded") return;
    setSubmitting(decision);
    setSubmitError(null);

    try {
      const res = await apiClient.submitRecipientConsent({ token, decision });
      setState((prev) =>
        prev.kind === "loaded"
          ? {
              kind: "loaded",
              data: {
                ...prev.data,
                status: res.status,
                revealed: res.revealed,
                reveal_at: res.reveal_at,
              },
            }
          : prev
      );
    } catch (err: unknown) {
      const apiErr = err instanceof ApiError ? err : ApiError.fromNetwork(err);
      if (apiErr.code === "NOT_FOUND") {
        setState({ kind: "invalid" });
      } else {
        setSubmitError(getLocalizedApiErrorMessage(apiErr, locale));
      }
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <section className="flex flex-1 items-center py-10 sm:py-14">
      <Container className="flex justify-center">
        <Card className="w-full max-w-xl space-y-6 border border-border bg-page p-6 sm:p-8">
          <div className="space-y-2 text-center">
            <h1 className="font-heading text-2xl font-black text-ink sm:text-3xl">
              {t.consent.pageTitle}
            </h1>
            <p className="text-sm text-ink-muted">{t.consent.subtitle}</p>
          </div>

          {state.kind === "loading" ? (
            <div className="space-y-4 py-2" aria-label={t.consent.loading}>
              <Skeleton className="h-20 w-full rounded-[var(--radius-control)]" />
              <Skeleton className="h-12 w-full rounded-[var(--radius-control)]" />
            </div>
          ) : state.kind === "invalid" ? (
            <div className="space-y-5 text-center">
              <div className="space-y-2 rounded-[var(--radius-control)] border border-border bg-card/50 p-4">
                <h2 className="font-heading text-lg font-bold text-ink">
                  {t.consent.invalidTitle}
                </h2>
                <p className="text-sm leading-relaxed text-ink-muted">
                  {t.consent.invalidBody}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <ButtonLink href="/wall" variant="secondary">
                  {t.consent.viewWall}
                </ButtonLink>
                <ButtonLink href="/" variant="ghost">
                  {t.consent.backHome}
                </ButtonLink>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <dl className="space-y-2 rounded-[var(--radius-control)] border border-border bg-card/45 p-4 text-sm">
                <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4">
                  <dt className="font-medium text-ink-muted">
                    {t.consent.wishTitleLabel}
                  </dt>
                  <dd className="font-semibold text-ink">
                    {state.data.wish_title}
                  </dd>
                </div>
                <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4">
                  <dt className="font-medium text-ink-muted">
                    {t.consent.fromNicknameLabel}
                  </dt>
                  <dd className="font-semibold text-ink">
                    {state.data.sender_nickname}
                  </dd>
                </div>
                <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4">
                  <dt className="font-medium text-ink-muted">
                    {t.consent.toNicknameLabel}
                  </dt>
                  <dd className="font-semibold text-ink">
                    {state.data.recipient_nickname}
                  </dd>
                </div>
              </dl>

              {state.data.status === "pending" ? (
                <>
                  <p className="rounded-[var(--radius-control)] border border-border bg-surface-soft px-4 py-3 text-sm leading-relaxed text-ink">
                    {state.data.revealed
                      ? t.consent.christmasNoteAfter
                      : t.consent.christmasNoteBefore}
                  </p>

                  {submitError ? (
                    <p
                      role="alert"
                      className="rounded-[var(--radius-control)] border border-error/50 bg-card/60 px-4 py-2.5 text-sm font-medium text-error"
                    >
                      {submitError}
                    </p>
                  ) : null}

                  <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
                    <Button
                      variant="primary"
                      loading={submitting === "verify"}
                      loadingLabel={t.consent.confirmingButton}
                      disabled={submitting !== null}
                      onClick={() => void handleDecision("verify")}
                    >
                      {t.consent.confirmButton}
                    </Button>
                    <Button
                      variant="secondary"
                      loading={submitting === "decline"}
                      loadingLabel={t.consent.decliningButton}
                      disabled={submitting !== null}
                      onClick={() => void handleDecision("decline")}
                    >
                      {t.consent.declineButton}
                    </Button>
                  </div>
                </>
              ) : (
                <div className="space-y-5 text-center">
                  <div className="space-y-2 rounded-[var(--radius-control)] border border-border bg-card/55 p-4">
                    <h2 className="font-heading text-lg font-bold text-ink">
                      {state.data.status === "verified"
                        ? t.consent.verifiedTitle
                        : state.data.status === "declined"
                          ? t.consent.declinedTitle
                          : t.consent.expiredTitle}
                    </h2>
                    <p className="text-sm leading-relaxed text-ink-muted">
                      {state.data.status === "verified"
                        ? state.data.revealed
                          ? t.consent.verifiedBodyAfter
                          : t.consent.verifiedBodyBefore
                        : state.data.status === "declined"
                          ? t.consent.declinedBody
                          : t.consent.expiredBody}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <ButtonLink href="/wall" variant="primary">
                      {t.consent.viewWall}
                    </ButtonLink>
                    <ButtonLink href="/" variant="secondary">
                      {t.consent.backHome}
                    </ButtonLink>
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>
      </Container>
    </section>
  );
}
