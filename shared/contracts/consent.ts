import { ApiError } from "./errors";

export type RecipientConsentDecision = "verify" | "decline";

export type RecipientConsentLookupStatus =
  | "pending"
  | "verified"
  | "declined"
  | "expired";

export interface RecipientConsentLookupResponse {
  status: RecipientConsentLookupStatus;
  wish_title: string;
  sender_nickname: string;
  recipient_nickname: string;
  reveal_at: string;
  revealed: boolean;
}

export interface RecipientConsentSubmitRequest {
  token: string;
  decision: RecipientConsentDecision;
}

export interface RecipientConsentSubmitResponse {
  status: "verified" | "declined";
  reveal_at: string;
  revealed: boolean;
}

export interface AdminResendConsentResponse {
  sent: boolean;
  skipped?: boolean;
}

export type AdminBulkEmailKind = "resend_consent" | "reveal_notification";

export interface AdminBulkEmailRequest {
  kind: AdminBulkEmailKind;
}

export interface AdminBulkEmailResponse {
  kind: AdminBulkEmailKind;
  eligible_count: number;
  sent_count: number;
  skipped_count: number;
  failed_count: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const VALID_LOOKUP_STATUSES = new Set<RecipientConsentLookupStatus>([
  "pending",
  "verified",
  "declined",
  "expired",
]);

export function parseRecipientConsentLookupResponse(
  raw: unknown,
): RecipientConsentLookupResponse {
  if (!isRecord(raw)) {
    throw ApiError.fromInvalidResponse(
      "RecipientConsentLookupResponse must be an object.",
    );
  }

  // Zero-leak guard: consent endpoint must NEVER expose real names or email
  if (
    "sender_real_name" in raw ||
    "recipient_real_name" in raw ||
    "recipient_email" in raw
  ) {
    throw ApiError.fromInvalidResponse(
      "Consent lookup payload must not expose real names or email.",
    );
  }

  if (
    typeof raw.status !== "string" ||
    !VALID_LOOKUP_STATUSES.has(raw.status as RecipientConsentLookupStatus) ||
    typeof raw.wish_title !== "string" ||
    typeof raw.sender_nickname !== "string" ||
    typeof raw.recipient_nickname !== "string" ||
    typeof raw.reveal_at !== "string" ||
    typeof raw.revealed !== "boolean"
  ) {
    throw ApiError.fromInvalidResponse(
      "Invalid RecipientConsentLookupResponse shape.",
    );
  }

  return {
    status: raw.status as RecipientConsentLookupStatus,
    wish_title: raw.wish_title,
    sender_nickname: raw.sender_nickname,
    recipient_nickname: raw.recipient_nickname,
    reveal_at: raw.reveal_at,
    revealed: raw.revealed,
  };
}

export function parseRecipientConsentSubmitResponse(
  raw: unknown,
): RecipientConsentSubmitResponse {
  if (!isRecord(raw)) {
    throw ApiError.fromInvalidResponse(
      "RecipientConsentSubmitResponse must be an object.",
    );
  }

  if (
    (raw.status !== "verified" && raw.status !== "declined") ||
    typeof raw.reveal_at !== "string" ||
    typeof raw.revealed !== "boolean"
  ) {
    throw ApiError.fromInvalidResponse(
      "Invalid RecipientConsentSubmitResponse shape.",
    );
  }

  return {
    status: raw.status,
    reveal_at: raw.reveal_at,
    revealed: raw.revealed,
  };
}

export function parseAdminResendConsentResponse(
  raw: unknown,
): AdminResendConsentResponse {
  if (!isRecord(raw) || typeof raw.sent !== "boolean") {
    throw ApiError.fromInvalidResponse(
      "Invalid AdminResendConsentResponse shape.",
    );
  }

  if (raw.skipped !== undefined && typeof raw.skipped !== "boolean") {
    throw ApiError.fromInvalidResponse(
      "Invalid AdminResendConsentResponse skipped flag.",
    );
  }

  return {
    sent: raw.sent,
    ...(raw.skipped !== undefined ? { skipped: raw.skipped } : {}),
  };
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

export function parseAdminBulkEmailResponse(
  raw: unknown,
): AdminBulkEmailResponse {
  if (
    !isRecord(raw) ||
    (raw.kind !== "resend_consent" && raw.kind !== "reveal_notification") ||
    !isNonNegativeInt(raw.eligible_count) ||
    !isNonNegativeInt(raw.sent_count) ||
    !isNonNegativeInt(raw.skipped_count) ||
    !isNonNegativeInt(raw.failed_count)
  ) {
    throw ApiError.fromInvalidResponse("Invalid AdminBulkEmailResponse shape.");
  }

  return {
    kind: raw.kind,
    eligible_count: raw.eligible_count,
    sent_count: raw.sent_count,
    skipped_count: raw.skipped_count,
    failed_count: raw.failed_count,
  };
}
