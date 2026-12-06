import { ApiError, type ValidationFieldError } from "./errors";
import { toWishId, type WishId } from "./ids";

export type WishStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "hidden"
  | "deleted";

export type RecipientConsentStatus =
  | "not_requested"
  | "pending"
  | "verified"
  | "declined";

export const WISH_LIMITS = {
  titleMax: 100,
  messageMax: 300,
  nicknameMax: 30,
  realNameMax: 50,
  emailMax: 254,
  defaultPageLimit: 20,
  maxPageLimit: 50,
} as const;

export interface CreateWishRequest {
  title: string;
  message: string;
  sender_nickname: string;
  sender_real_name: string;
  recipient_nickname: string;
  recipient_real_name: string;
  recipient_email?: string | null;
  sender_consent_reveal: boolean;
}

export interface CreateWishResponse {
  id: WishId;
  status: "pending";
}

export interface PublicWishItem {
  id: WishId;
  title: string;
  message: string;
  sender_nickname: string;
  recipient_nickname: string;
  sender_real_name: string | null;
  recipient_real_name: string | null;
  like_count: number;
  liked: boolean;
  published_at: string;
  revealed: boolean;
}

export interface WishListQuery {
  cursor?: string;
  limit?: number;
}

export interface WishListResponse {
  items: PublicWishItem[];
  next_cursor: string | null;
}

export interface LikeWishResponse {
  liked: boolean;
  like_count: number;
}

export function countUnicodeChars(value: string): number {
  return Array.from(value).length;
}

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; errors: ValidationFieldError[] };

function validateRequiredText(
  value: unknown,
  field: string,
  max: number,
  errors: ValidationFieldError[]
): string {
  const trimmed = typeof value === "string" ? value.trim() : "";
  const len = countUnicodeChars(trimmed);
  if (len === 0) {
    errors.push({ field, code: "REQUIRED" });
  } else if (len > max) {
    errors.push({ field, code: "TOO_LONG", max });
  }
  return trimmed;
}

export function validateCreateWishInput(
  input: CreateWishRequest
): ValidationResult<CreateWishRequest> {
  const errors: ValidationFieldError[] = [];

  const title = validateRequiredText(
    input.title,
    "title",
    WISH_LIMITS.titleMax,
    errors
  );
  const message = validateRequiredText(
    input.message,
    "message",
    WISH_LIMITS.messageMax,
    errors
  );
  const sender_nickname = validateRequiredText(
    input.sender_nickname,
    "sender_nickname",
    WISH_LIMITS.nicknameMax,
    errors
  );
  const sender_real_name = validateRequiredText(
    input.sender_real_name,
    "sender_real_name",
    WISH_LIMITS.realNameMax,
    errors
  );
  const recipient_nickname = validateRequiredText(
    input.recipient_nickname,
    "recipient_nickname",
    WISH_LIMITS.nicknameMax,
    errors
  );
  const recipient_real_name = validateRequiredText(
    input.recipient_real_name,
    "recipient_real_name",
    WISH_LIMITS.realNameMax,
    errors
  );

  let normalizedEmail: string | null = null;
  if (
    typeof input.recipient_email === "string" &&
    input.recipient_email.trim().length > 0
  ) {
    const trimmedEmail = input.recipient_email.trim();
    if (countUnicodeChars(trimmedEmail) > WISH_LIMITS.emailMax) {
      errors.push({
        field: "recipient_email",
        code: "TOO_LONG",
        max: WISH_LIMITS.emailMax,
      });
    } else if (!SIMPLE_EMAIL_REGEX.test(trimmedEmail)) {
      errors.push({ field: "recipient_email", code: "INVALID_EMAIL" });
    } else {
      normalizedEmail = trimmedEmail;
    }
  }

  if (input.sender_consent_reveal !== true) {
    errors.push({
      field: "sender_consent_reveal",
      code: "CONSENT_REQUIRED",
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      title,
      message,
      sender_nickname,
      sender_real_name,
      recipient_nickname,
      recipient_real_name,
      recipient_email: normalizedEmail,
      sender_consent_reveal: true,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

export function parseCreateWishResponse(raw: unknown): CreateWishResponse {
  if (!isRecord(raw) || typeof raw.id !== "string" || raw.status !== "pending") {
    throw ApiError.fromInvalidResponse("Invalid CreateWishResponse shape.");
  }
  return {
    id: toWishId(raw.id),
    status: "pending",
  };
}

export function parsePublicWishItem(raw: unknown): PublicWishItem {
  if (!isRecord(raw)) {
    throw ApiError.fromInvalidResponse("PublicWishItem must be an object.");
  }

  // Enforce recipient privacy: recipient_email must never be exposed publicly
  if ("recipient_email" in raw) {
    throw ApiError.fromInvalidResponse(
      "Public wish payload must not expose recipient_email."
    );
  }

  if (
    typeof raw.id !== "string" ||
    typeof raw.title !== "string" ||
    typeof raw.message !== "string" ||
    typeof raw.sender_nickname !== "string" ||
    typeof raw.recipient_nickname !== "string" ||
    !isNullableString(raw.sender_real_name) ||
    !isNullableString(raw.recipient_real_name) ||
    typeof raw.like_count !== "number" ||
    !Number.isInteger(raw.like_count) ||
    raw.like_count < 0 ||
    typeof raw.liked !== "boolean" ||
    typeof raw.published_at !== "string" ||
    typeof raw.revealed !== "boolean"
  ) {
    throw ApiError.fromInvalidResponse("Invalid PublicWishItem shape.");
  }

  // Enforce reveal privacy invariant: before reveal, real names must be null
  if (
    raw.revealed === false &&
    (raw.sender_real_name !== null || raw.recipient_real_name !== null)
  ) {
    throw ApiError.fromInvalidResponse(
      "Public wish payload leaked real names before reveal."
    );
  }

  return {
    id: toWishId(raw.id),
    title: raw.title,
    message: raw.message,
    sender_nickname: raw.sender_nickname,
    recipient_nickname: raw.recipient_nickname,
    sender_real_name: raw.sender_real_name,
    recipient_real_name: raw.recipient_real_name,
    like_count: raw.like_count,
    liked: raw.liked,
    published_at: raw.published_at,
    revealed: raw.revealed,
  };
}

export function parseWishListResponse(raw: unknown): WishListResponse {
  if (
    !isRecord(raw) ||
    !Array.isArray(raw.items) ||
    !isNullableString(raw.next_cursor)
  ) {
    throw ApiError.fromInvalidResponse("Invalid WishListResponse shape.");
  }

  return {
    items: raw.items.map(parsePublicWishItem),
    next_cursor: raw.next_cursor,
  };
}

export function parseLikeWishResponse(raw: unknown): LikeWishResponse {
  if (
    !isRecord(raw) ||
    typeof raw.liked !== "boolean" ||
    typeof raw.like_count !== "number" ||
    !Number.isInteger(raw.like_count) ||
    raw.like_count < 0
  ) {
    throw ApiError.fromInvalidResponse("Invalid LikeWishResponse shape.");
  }

  return {
    liked: raw.liked,
    like_count: raw.like_count,
  };
}
