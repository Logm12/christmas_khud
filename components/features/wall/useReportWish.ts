"use client";

import { useCallback, useRef, useState } from "react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { apiClient, createIdempotencyKey } from "@/lib/client";
import {
  ApiError,
  getLocalizedApiErrorMessage,
  getLocalizedValidationMessage,
  validateCreateReportInput,
  type IdempotencyKey,
  type ReportReason,
  type WishId,
} from "@/shared/contracts";

export function useReportWish() {
  const { locale } = useLanguage();

  const [reason, setReason] = useState<ReportReason>("attack");
  const [details, setDetails] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const idempotencyKeyRef = useRef<IdempotencyKey | null>(null);

  const reset = useCallback(() => {
    idempotencyKeyRef.current = null;
    setReason("attack");
    setDetails("");
    setFieldError(null);
    setSubmitError(null);
    setSubmitting(false);
    setSubmitted(false);
  }, []);

  const changeReason = useCallback((next: ReportReason) => {
    idempotencyKeyRef.current = null;
    setReason(next);
    setFieldError(null);
    setSubmitError(null);
  }, []);

  const changeDetails = useCallback((next: string) => {
    idempotencyKeyRef.current = null;
    setDetails(next);
    setFieldError(null);
    setSubmitError(null);
  }, []);

  const submit = useCallback(
    async (wishId: WishId) => {
      if (submitting) return;

      const validation = validateCreateReportInput({
        reason,
        details: details.trim().length > 0 ? details : null,
      });

      if (!validation.ok) {
        const first = validation.errors[0];
        setFieldError(
          first ? getLocalizedValidationMessage(first, locale) : null
        );
        return;
      }

      if (!idempotencyKeyRef.current) {
        idempotencyKeyRef.current = createIdempotencyKey();
      }

      setSubmitting(true);
      setFieldError(null);
      setSubmitError(null);

      try {
        await apiClient.reportWish(wishId, validation.data, {
          idempotencyKey: idempotencyKeyRef.current,
        });
        setSubmitted(true);
      } catch (err: unknown) {
        const apiErr =
          err instanceof ApiError ? err : ApiError.fromNetwork(err);
        if (apiErr.code === "CONFLICT") {
          idempotencyKeyRef.current = null;
        }
        setSubmitError(getLocalizedApiErrorMessage(apiErr, locale));
      } finally {
        setSubmitting(false);
      }
    },
    [details, locale, reason, submitting]
  );

  return {
    reason,
    details,
    fieldError,
    submitError,
    submitting,
    submitted,
    reset,
    changeReason,
    changeDetails,
    submit,
  };
}
