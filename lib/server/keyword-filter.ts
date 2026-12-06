import "server-only";
import {
  BLOCKED_NORMALIZED_PHRASES,
  BLOCKED_PUBLIC_TEXT_PII_PATTERNS,
} from "./blocked-keywords";

const ZERO_WIDTH_AND_CONTROL_REGEX =
  /[\u0000-\u001F\u007F\u200B-\u200D\u2060\uFEFF\u00AD]/g;

export function normalizeForModeration(raw: string): string {
  const withoutInvisible = raw
    .normalize("NFKC")
    .replace(ZERO_WIDTH_AND_CONTROL_REGEX, "");

  const foldedVietnamese = withoutInvisible
    .replace(/[đĐ]/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  const foldedLeet = foldedVietnamese
    .replace(/@/g, "a")
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/5/g, "s");

  return foldedLeet
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const PHRASE_REGEXES = BLOCKED_NORMALIZED_PHRASES.map((phrase) => {
  const normalized = phrase.trim().toLowerCase();
  const compact = normalized.replace(/\s+/g, "");
  return {
    compact,
    wordBoundaryRegex: new RegExp(
      `(?:^| )${escapeRegex(normalized)}(?: |$)`,
      "i",
    ),
    spacedObfuscationRegex:
      compact.length >= 4
        ? new RegExp(
            `(?:^| )${compact.split("").map(escapeRegex).join("\\s*")}(?: |$)`,
            "i",
          )
        : null,
  };
});

export interface ModerationCheckResult {
  blocked: boolean;
}

export function checkTextModeration(
  raw: string | null | undefined,
): ModerationCheckResult {
  if (!raw) return { blocked: false };

  const cleanedRaw = raw
    .normalize("NFKC")
    .replace(ZERO_WIDTH_AND_CONTROL_REGEX, "");

  for (const pattern of BLOCKED_PUBLIC_TEXT_PII_PATTERNS) {
    if (pattern.test(cleanedRaw)) {
      return { blocked: true };
    }
  }

  const normalized = normalizeForModeration(cleanedRaw);
  if (!normalized) return { blocked: false };

  const compact = normalized.replace(/\s+/g, "");

  for (const entry of PHRASE_REGEXES) {
    if (entry.wordBoundaryRegex.test(normalized)) {
      return { blocked: true };
    }
    if (
      entry.spacedObfuscationRegex &&
      compact.includes(entry.compact) &&
      entry.spacedObfuscationRegex.test(normalized)
    ) {
      return { blocked: true };
    }
  }

  return { blocked: false };
}

/**
 * Moderates all text fields of a wish (`title`, `message`, nicknames, and real names).
 * Does NOT apply public-text email regex to the dedicated private `recipient_email` field.
 */
export function checkWishModeration(fields: {
  title: string;
  message: string;
  sender_nickname: string;
  sender_real_name: string;
  recipient_nickname: string;
  recipient_real_name: string;
}): ModerationCheckResult {
  const values = [
    fields.title,
    fields.message,
    fields.sender_nickname,
    fields.sender_real_name,
    fields.recipient_nickname,
    fields.recipient_real_name,
  ];

  for (const value of values) {
    if (checkTextModeration(value).blocked) {
      return { blocked: true };
    }
  }
  return { blocked: false };
}
