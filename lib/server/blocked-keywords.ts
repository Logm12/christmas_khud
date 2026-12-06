import "server-only";

/**
 * Baseline server-side blocked keywords & phrases for VNU-IS Winter Lights 2026.
 *
 * Guidelines:
 * - Kept strictly server-side; NEVER sent to clients or echoed in error responses.
 * - Project Lead can safely edit/extend these arrays before launch.
 */

export const BLOCKED_NORMALIZED_PHRASES: readonly string[] = [
  // Vietnamese profanity / insults (diacritic-folded)
  "dit me",
  "du ma",
  "du me",
  "dmm",
  "dm may",
  "vcl",
  "vkl",
  "vl",
  "cc",
  "clm",
  "clmm",
  "con cac",
  "cai lon",
  "mat day",
  "do ngu",
  "thang ngu",
  "con ngu",
  "chet di",
  "tu tu di",
  "di chet di",
  "oc cho",
  "suc vat",
  "cho chet",
  "do khon nan",

  // English profanity / severe harassment
  "fuck",
  "fucking",
  "motherfucker",
  "bitch",
  "asshole",
  "bastard",
  "slut",
  "whore",
  "kys",
  "kill yourself",

  // Common spam / scam triggers
  "nha cai uy tin",
  "ca do bong da",
  "cho vay nang lai",
  "danh bac online",
];

/**
 * Basic PII / contact patterns blocked inside public-facing text fields
 * (`title`, `message`, nicknames, names) — NOT applied to the dedicated private `recipient_email` field.
 */
export const BLOCKED_PUBLIC_TEXT_PII_PATTERNS: readonly RegExp[] = [
  /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i,
  /(?:\+84|84|0)(?:[\s.-]*\d){9,10}\b/,
];
