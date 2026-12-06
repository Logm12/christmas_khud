import "server-only";
import {
  toWishId,
  type PublicWishItem,
  type RecipientConsentStatus,
  type WishStatus,
} from "@/shared/contracts";
import { ServerApiError } from "./errors";

export interface PublicWishSourceRow {
  id: string;
  title: string;
  message: string;
  sender_nickname: string;
  recipient_nickname: string;
  sender_real_name: string | null;
  recipient_real_name: string | null;
  sender_consent_reveal: boolean;
  recipient_consent_status: RecipientConsentStatus;
  status: WishStatus;
  like_count: number;
  published_at: string;
}

/**
 * Strict server-side projection for public wall items (`PublicWishItem`).
 *
 * P0 Privacy & Reveal Invariants:
 * 1. Before `reveal_at` (`revealed === false`), `sender_real_name` and `recipient_real_name` MUST be `null`.
 * 2. Non-approved wishes NEVER reveal real names.
 * 3. `sender_real_name` reveals ONLY when `revealed && approved && sender_consent_reveal`.
 * 4. `recipient_real_name` reveals ONLY when `revealed && approved && recipient_consent_status === 'verified' && revealRecipientEnabled`.
 * 5. `recipient_email` is NEVER present on `PublicWishItem`.
 */
export function toPublicWish(
  row: PublicWishSourceRow,
  options: {
    revealed: boolean;
    revealRecipientEnabled: boolean;
    liked: boolean;
  },
): PublicWishItem {
  const isApprovedAndRevealed = options.revealed && row.status === "approved";

  const senderRealName =
    isApprovedAndRevealed && row.sender_consent_reveal
      ? row.sender_real_name
      : null;

  const recipientRealName =
    isApprovedAndRevealed &&
    options.revealRecipientEnabled &&
    row.recipient_consent_status === "verified"
      ? row.recipient_real_name
      : null;

  return {
    id: toWishId(row.id),
    title: row.title,
    message: row.message,
    sender_nickname: row.sender_nickname,
    recipient_nickname: row.recipient_nickname,
    sender_real_name: senderRealName,
    recipient_real_name: recipientRealName,
    like_count: row.like_count,
    liked: options.liked,
    published_at: row.published_at,
    revealed: isApprovedAndRevealed,
  };
}

export interface KeysetCursor {
  ts: string;
  id: string;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ISO_TIMESTAMP_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;

/**
 * Normalizes ISO-8601 timestamps for safe PostgREST keyset filtering:
 * - Converts `+00:00` / `-00:00` offsets to `Z` while keeping microsecond precision
 * - Rejects non-ISO dates (including commas/spaces that could break `.or()`)
 */
export function normalizeCursorTimestamp(rawTs: string): string {
  const trimmed = rawTs.trim();
  if (!ISO_TIMESTAMP_REGEX.test(trimmed) || Number.isNaN(Date.parse(trimmed))) {
    throw new ServerApiError({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Tham số cursor không hợp lệ.",
      field: "cursor",
    });
  }

  if (trimmed.endsWith("+00:00") || trimmed.endsWith("-00:00")) {
    return `${trimmed.slice(0, -6)}Z`;
  }
  if (trimmed.endsWith("Z")) {
    return trimmed;
  }
  return new Date(trimmed).toISOString();
}

export function encodeCursor(cursor: KeysetCursor): string {
  const normalized: KeysetCursor = {
    ts: normalizeCursorTimestamp(cursor.ts),
    id: cursor.id.toLowerCase(),
  };
  return Buffer.from(JSON.stringify(normalized), "utf8").toString("base64url");
}

export function decodeCursor(raw: string): KeysetCursor {
  try {
    const decoded = Buffer.from(raw, "base64url").toString("utf8");
    const parsed = JSON.parse(decoded) as Partial<KeysetCursor>;
    if (
      typeof parsed.ts !== "string" ||
      typeof parsed.id !== "string" ||
      !UUID_REGEX.test(parsed.id)
    ) {
      throw new Error("Invalid cursor payload");
    }
    return {
      ts: normalizeCursorTimestamp(parsed.ts),
      id: parsed.id.toLowerCase(),
    };
  } catch {
    throw new ServerApiError({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Tham số cursor không hợp lệ.",
      field: "cursor",
    });
  }
}
