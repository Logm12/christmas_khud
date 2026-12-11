"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useToast } from "@/components/ui";
import { apiClient, createIdempotencyKey } from "@/lib/client";
import { setLastSubmissionReceipt } from "@/lib/client/submission-receipt";
import {
  ApiError,
  getLocalizedApiErrorMessage,
  getLocalizedValidationMessage,
  validateCreateWishInput,
  type CreateWishRequest,
  type IdempotencyKey,
} from "@/shared/contracts";

export interface WishFormValues {
  title: string;
  message: string;
  sender_nickname: string;
  sender_real_name: string;
  recipient_nickname: string;
  recipient_real_name: string;
  recipient_email: string;
  sender_consent_reveal: boolean;
}

const INITIAL_VALUES: WishFormValues = {
  title: "",
  message: "",
  sender_nickname: "",
  sender_real_name: "",
  recipient_nickname: "",
  recipient_real_name: "",
  recipient_email: "",
  sender_consent_reveal: false,
};

export type WishFormErrors = Partial<Record<keyof WishFormValues, string>>;

export function useSendWishForm() {
  const router = useRouter();
  const { locale } = useLanguage();
  const { toast } = useToast();

  const [values, setValues] = useState<WishFormValues>(INITIAL_VALUES);
  const [fieldErrors, setFieldErrors] = useState<WishFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const idempotencyKeyRef = useRef<IdempotencyKey | null>(null);
  const inFlightRef = useRef(false);

  const updateField = useCallback(
    <K extends keyof WishFormValues>(field: K, value: WishFormValues[K]) => {
      idempotencyKeyRef.current = null;
      setValues((prev) => ({ ...prev, [field]: value }));
      setFieldErrors((prev) => {
        if (!prev[field]) return prev;
        const next = { ...prev };
        delete next[field];
        return next;
      });
      setFormError(null);
    },
    []
  );

  const clearDraft = useCallback(() => {
    idempotencyKeyRef.current = null;
    setValues(INITIAL_VALUES);
    setFieldErrors({});
    setFormError(null);
  }, []);

  const hasAnyContent =
    values.title.trim().length > 0 ||
    values.message.trim().length > 0 ||
    values.sender_nickname.trim().length > 0 ||
    values.sender_real_name.trim().length > 0 ||
    values.recipient_nickname.trim().length > 0 ||
    values.recipient_real_name.trim().length > 0 ||
    values.recipient_email.trim().length > 0 ||
    values.sender_consent_reveal;

  const submit = useCallback(async () => {
    if (inFlightRef.current || submitting) {
      return;
    }

    const requestPayload: CreateWishRequest = {
      title: values.title,
      message: values.message,
      sender_nickname: values.sender_nickname,
      sender_real_name: values.sender_real_name,
      recipient_nickname: values.recipient_nickname,
      recipient_real_name: values.recipient_real_name,
      recipient_email:
        values.recipient_email.trim().length > 0
          ? values.recipient_email
          : null,
      sender_consent_reveal: values.sender_consent_reveal,
    };

    const validation = validateCreateWishInput(requestPayload);
    if (!validation.ok) {
      const nextErrors: WishFormErrors = {};
      for (const issue of validation.errors) {
        const field = issue.field as keyof WishFormValues;
        if (!nextErrors[field]) {
          nextErrors[field] = getLocalizedValidationMessage(issue, locale);
        }
      }
      setFieldErrors(nextErrors);
      setFormError(null);
      return;
    }

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = createIdempotencyKey();
    }

    inFlightRef.current = true;
    setSubmitting(true);
    setFieldErrors({});
    setFormError(null);

    try {
      const created = await apiClient.createWish(validation.data, {
        idempotencyKey: idempotencyKeyRef.current,
      });
      if (
        process.env.NEXT_PUBLIC_USE_MOCK_API === "true" &&
        typeof window !== "undefined"
      ) {
        try {
          window.sessionStorage.setItem(
            "wl_last_wish_receipt",
            JSON.stringify({ id: created.id, status: created.status }),
          );
        } catch {
          // ignore storage errors
        }
      }
      setLastSubmissionReceipt(created);
      router.push("/received");
    } catch (err: unknown) {
      const apiError =
        err instanceof ApiError ? err : ApiError.fromNetwork(err);
      const localized = getLocalizedApiErrorMessage(apiError, locale);

      if (apiError.code === "CONFLICT") {
        idempotencyKeyRef.current = null;
      }

      if (apiError.field && apiError.field in INITIAL_VALUES) {
        const fieldKey = apiError.field as keyof WishFormValues;
        setFieldErrors({ [fieldKey]: localized });
      } else {
        setFormError(localized);
      }

      toast({ message: localized, variant: "error" });
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  }, [locale, router, submitting, toast, values]);

  return {
    values,
    fieldErrors,
    formError,
    submitting,
    hasAnyContent,
    updateField,
    clearDraft,
    submit,
  };
}
