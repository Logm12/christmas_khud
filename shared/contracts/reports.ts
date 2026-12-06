import { ApiError, type ValidationFieldError } from "./errors";
import { countUnicodeChars, type ValidationResult } from "./wishes";

export const REPORT_REASONS = [
  "attack",
  "spam",
  "privacy",
  "inappropriate",
  "other",
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_LIMITS = {
  detailsMax: 300,
} as const;

export interface CreateReportRequest {
  reason: ReportReason;
  details?: string | null;
}

export interface CreateReportResponse {
  status: "received";
}

export function isReportReason(value: unknown): value is ReportReason {
  return (
    typeof value === "string" &&
    (REPORT_REASONS as readonly string[]).includes(value)
  );
}

export function validateCreateReportInput(
  input: CreateReportRequest
): ValidationResult<CreateReportRequest> {
  const errors: ValidationFieldError[] = [];

  if (!isReportReason(input.reason)) {
    errors.push({ field: "reason", code: "INVALID_REASON" });
  }

  const trimmedDetails =
    typeof input.details === "string" ? input.details.trim() : "";
  const detailsLen = countUnicodeChars(trimmedDetails);

  if (input.reason === "other" && detailsLen === 0) {
    errors.push({ field: "details", code: "DETAILS_REQUIRED" });
  } else if (detailsLen > REPORT_LIMITS.detailsMax) {
    errors.push({
      field: "details",
      code: "TOO_LONG",
      max: REPORT_LIMITS.detailsMax,
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      reason: input.reason,
      details: detailsLen > 0 ? trimmedDetails : null,
    },
  };
}

export function parseCreateReportResponse(raw: unknown): CreateReportResponse {
  if (
    typeof raw !== "object" ||
    raw === null ||
    !("status" in raw) ||
    (raw as { status: unknown }).status !== "received"
  ) {
    throw ApiError.fromInvalidResponse("Invalid CreateReportResponse shape.");
  }
  return { status: "received" };
}
