import "server-only";
import {
  getEmailSender,
  isEmailSenderConfigured,
  type EmailSendResult,
} from "./email";
import { getServerEnv } from "./env";
import { generateRandomTokenHex, hmacSha256Hex } from "./hash";
import { getBackendStore } from "./store";

const CONSENT_TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

export function hashConsentToken(rawToken: string): string {
  const { cookieSecret } = getServerEnv();
  return hmacSha256Hex(cookieSecret, `consent:${rawToken.trim().toLowerCase()}`);
}

export function buildConsentVerificationUrl(rawToken: string): string {
  const { appBaseUrl } = getServerEnv();
  return `${appBaseUrl}/consent?token=${encodeURIComponent(rawToken)}`;
}

export async function createConsentTokenForWish(
  wishId: string,
): Promise<string> {
  const rawToken = generateRandomTokenHex(32);
  const tokenHash = hashConsentToken(rawToken);
  const expiresAt = new Date(Date.now() + CONSENT_TOKEN_TTL_MS).toISOString();

  const store = getBackendStore();
  await store.createRecipientConsentToken({
    wishId,
    tokenHash,
    expiresAt,
  });

  return rawToken;
}

/**
 * Creates a fresh single-use token and dispatches the recipient consent email
 * ONLY when the wish is `approved`, has a `recipient_email`, and `recipient_consent_status === 'pending'`.
 *
 * Fail-safe: email provider errors never revert or fail wish approval.
 */
export async function issueAndSendRecipientConsent(
  wishId: string,
): Promise<EmailSendResult> {
  const store = getBackendStore();
  const target = await store.getWishConsentEmailTarget(wishId);

  if (
    !target ||
    target.status !== "approved" ||
    !target.recipient_email ||
    target.recipient_consent_status !== "pending"
  ) {
    return { sent: false, skipped: true };
  }

  const sender = getEmailSender();
  if (!isEmailSenderConfigured(sender)) {
    return { sent: false, skipped: true };
  }

  const rawToken = await createConsentTokenForWish(target.id);
  const env = getServerEnv();
  const consentUrl = buildConsentVerificationUrl(rawToken);

  try {
    return await sender.sendRecipientConsentEmail({
      to: target.recipient_email,
      consentUrl,
      wishTitle: target.title,
      senderNickname: target.sender_nickname,
      recipientNickname: target.recipient_nickname,
      revealAtIso: env.revealAtIso,
    });
  } catch (err) {
    const errorName = err instanceof Error ? err.name : "UnknownError";
    console.error(`[EMAIL_ERROR] Failed sending consent email (${errorName})`);
    return { sent: false };
  }
}
