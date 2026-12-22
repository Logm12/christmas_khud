import { ApiError } from "./errors";
import { toReportId, toWishId, type ReportId, type WishId } from "./ids";
import { isReportReason, type ReportReason } from "./reports";
import type { RecipientConsentStatus, WishStatus } from "./wishes";

export interface AdminLoginRequest {
  username: string;
  password: string;
}

export interface AdminSessionResponse {
  authenticated: boolean;
  username?: string;
}

export interface AdminWishItem {
  id: WishId;
  title: string;
  message: string;
  sender_nickname: string;
  sender_real_name: string;
  recipient_nickname: string;
  recipient_real_name: string;
  has_recipient_email: boolean;
  sender_consent_reveal: boolean;
  recipient_consent_status: RecipientConsentStatus;
  status: WishStatus;
  like_count: number;
  open_report_count: number;
  created_at: string;
  published_at: string | null;
}

export interface AdminWishListQuery {
  status?: WishStatus;
  cursor?: string;
  limit?: number;
}

export interface AdminWishListResponse {
  items: AdminWishItem[];
  next_cursor: string | null;
}

export type AdminWishModerationAction =
  | "approve"
  | "reject"
  | "hide"
  | "delete";

export interface AdminWishModerationRequest {
  action: AdminWishModerationAction;
}

export interface AdminWishModerationResponse {
  id: WishId;
  status: WishStatus;
}

export type AdminWishBulkModerationAction = "approve" | "reject";

export interface AdminWishBulkModerationRequest {
  action: AdminWishBulkModerationAction;
}

export interface AdminWishBulkModerationResponse {
  action: AdminWishBulkModerationAction;
  status: Extract<WishStatus, "approved" | "rejected">;
  updated_count: number;
}

export type ReportStatus = "open" | "resolved";

export interface AdminReportItem {
  id: ReportId;
  wish_id: WishId;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  created_at: string;
  resolved_at: string | null;
}

export interface AdminReportGroup {
  wish: AdminWishItem;
  reports: AdminReportItem[];
}

export interface AdminReportListQuery {
  cursor?: string;
  limit?: number;
}

export interface AdminReportListResponse {
  items: AdminReportGroup[];
  next_cursor: string | null;
}

export type AdminReportModerationAction = "retain" | "hide" | "delete";

export interface AdminReportModerationRequest {
  action: AdminReportModerationAction;
}

export interface AdminReportModerationResponse {
  wish_id: WishId;
  status: WishStatus;
  resolved_count: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isWishStatus(value: unknown): value is WishStatus {
  return (
    value === "pending" ||
    value === "approved" ||
    value === "rejected" ||
    value === "hidden" ||
    value === "deleted"
  );
}

function isRecipientConsentStatus(
  value: unknown
): value is RecipientConsentStatus {
  return (
    value === "not_requested" ||
    value === "pending" ||
    value === "verified" ||
    value === "declined"
  );
}

export function parseAdminSessionResponse(raw: unknown): AdminSessionResponse {
  if (!isRecord(raw) || typeof raw.authenticated !== "boolean") {
    throw ApiError.fromInvalidResponse("Invalid AdminSessionResponse shape.");
  }
  if (raw.username !== undefined && typeof raw.username !== "string") {
    throw ApiError.fromInvalidResponse("Invalid AdminSessionResponse username.");
  }
  return {
    authenticated: raw.authenticated,
    username: raw.username,
  };
}

export function parseAdminWishItem(raw: unknown): AdminWishItem {
  if (!isRecord(raw)) {
    throw ApiError.fromInvalidResponse("AdminWishItem must be an object.");
  }
  if (
    typeof raw.id !== "string" ||
    typeof raw.title !== "string" ||
    typeof raw.message !== "string" ||
    typeof raw.sender_nickname !== "string" ||
    typeof raw.sender_real_name !== "string" ||
    typeof raw.recipient_nickname !== "string" ||
    typeof raw.recipient_real_name !== "string" ||
    typeof raw.has_recipient_email !== "boolean" ||
    typeof raw.sender_consent_reveal !== "boolean" ||
    !isRecipientConsentStatus(raw.recipient_consent_status) ||
    !isWishStatus(raw.status) ||
    typeof raw.like_count !== "number" ||
    typeof raw.open_report_count !== "number" ||
    typeof raw.created_at !== "string" ||
    !isNullableString(raw.published_at)
  ) {
    throw ApiError.fromInvalidResponse("Invalid AdminWishItem shape.");
  }

  return {
    id: toWishId(raw.id),
    title: raw.title,
    message: raw.message,
    sender_nickname: raw.sender_nickname,
    sender_real_name: raw.sender_real_name,
    recipient_nickname: raw.recipient_nickname,
    recipient_real_name: raw.recipient_real_name,
    has_recipient_email: raw.has_recipient_email,
    sender_consent_reveal: raw.sender_consent_reveal,
    recipient_consent_status: raw.recipient_consent_status,
    status: raw.status,
    like_count: raw.like_count,
    open_report_count: raw.open_report_count,
    created_at: raw.created_at,
    published_at: raw.published_at,
  };
}

export function parseAdminWishListResponse(
  raw: unknown
): AdminWishListResponse {
  if (
    !isRecord(raw) ||
    !Array.isArray(raw.items) ||
    !isNullableString(raw.next_cursor)
  ) {
    throw ApiError.fromInvalidResponse("Invalid AdminWishListResponse shape.");
  }

  return {
    items: raw.items.map(parseAdminWishItem),
    next_cursor: raw.next_cursor,
  };
}

export function parseAdminWishModerationResponse(
  raw: unknown
): AdminWishModerationResponse {
  if (!isRecord(raw) || typeof raw.id !== "string" || !isWishStatus(raw.status)) {
    throw ApiError.fromInvalidResponse(
      "Invalid AdminWishModerationResponse shape."
    );
  }
  return {
    id: toWishId(raw.id),
    status: raw.status,
  };
}

export function parseAdminWishBulkModerationResponse(
  raw: unknown
): AdminWishBulkModerationResponse {
  if (
    !isRecord(raw) ||
    (raw.action !== "approve" && raw.action !== "reject") ||
    (raw.status !== "approved" && raw.status !== "rejected") ||
    typeof raw.updated_count !== "number" ||
    !Number.isInteger(raw.updated_count) ||
    raw.updated_count < 0
  ) {
    throw ApiError.fromInvalidResponse(
      "Invalid AdminWishBulkModerationResponse shape."
    );
  }
  return {
    action: raw.action,
    status: raw.status,
    updated_count: raw.updated_count,
  };
}

function parseAdminReportItem(raw: unknown): AdminReportItem {
  if (!isRecord(raw)) {
    throw ApiError.fromInvalidResponse("AdminReportItem must be an object.");
  }
  if (
    typeof raw.id !== "string" ||
    typeof raw.wish_id !== "string" ||
    !isReportReason(raw.reason) ||
    !isNullableString(raw.details) ||
    (raw.status !== "open" && raw.status !== "resolved") ||
    typeof raw.created_at !== "string" ||
    !isNullableString(raw.resolved_at)
  ) {
    throw ApiError.fromInvalidResponse("Invalid AdminReportItem shape.");
  }
  return {
    id: toReportId(raw.id),
    wish_id: toWishId(raw.wish_id),
    reason: raw.reason,
    details: raw.details,
    status: raw.status,
    created_at: raw.created_at,
    resolved_at: raw.resolved_at,
  };
}

export function parseAdminReportListResponse(
  raw: unknown
): AdminReportListResponse {
  if (
    !isRecord(raw) ||
    !Array.isArray(raw.items) ||
    !isNullableString(raw.next_cursor)
  ) {
    throw ApiError.fromInvalidResponse(
      "Invalid AdminReportListResponse shape."
    );
  }

  const items: AdminReportGroup[] = raw.items.map((group) => {
    if (!isRecord(group) || !Array.isArray(group.reports)) {
      throw ApiError.fromInvalidResponse("Invalid AdminReportGroup shape.");
    }
    return {
      wish: parseAdminWishItem(group.wish),
      reports: group.reports.map(parseAdminReportItem),
    };
  });

  return {
    items,
    next_cursor: raw.next_cursor,
  };
}

export function parseAdminReportModerationResponse(
  raw: unknown
): AdminReportModerationResponse {
  if (
    !isRecord(raw) ||
    typeof raw.wish_id !== "string" ||
    !isWishStatus(raw.status) ||
    typeof raw.resolved_count !== "number"
  ) {
    throw ApiError.fromInvalidResponse(
      "Invalid AdminReportModerationResponse shape."
    );
  }
  return {
    wish_id: toWishId(raw.wish_id),
    status: raw.status,
    resolved_count: raw.resolved_count,
  };
}
