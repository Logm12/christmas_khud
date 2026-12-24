import "server-only";
import { getRevealStatus } from "./clock";
import {
  buildConsentVerificationUrl,
  createConsentTokenForWish,
  issueAndSendRecipientConsent,
} from "./consent";
import {
  getEmailSender,
  isEmailSenderConfigured,
  type EmailSendResult,
} from "./email";
import { getServerEnv } from "./env";
import { ServerApiError } from "./errors";
import { getBackendStore } from "./store";

export interface BulkEmailSummary {
  eligible_count: number;
  sent_count: number;
  skipped_count: number;
  failed_count: number;
}

export interface BatchDispatchOptions {
  concurrency?: number;
  delayMs?: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function dispatchInBatches<T, R>(
  items: readonly T[],
  worker: (item: T) => Promise<R>,
  options: BatchDispatchOptions = {},
): Promise<R[]> {
  const concurrency = Math.max(1, Math.floor(options.concurrency ?? 2));
  const defaultDelay = process.env.NODE_ENV === "test" ? 0 : 400;
  const delayMs = Math.max(0, options.delayMs ?? defaultDelay);

  const results: R[] = [];
  for (let i = 0; i < items.length; i += concurrency) {
    const chunk = items.slice(i, i + concurrency);
    const chunkResults = await Promise.all(chunk.map((item) => worker(item)));
    results.push(...chunkResults);

    const hasMore = i + concurrency < items.length;
    if (hasMore && delayMs > 0) {
      await sleep(delayMs);
    }
  }
  return results;
}

export function summarizeEmailResults(
  results: readonly EmailSendResult[],
): BulkEmailSummary {
  let sent_count = 0;
  let skipped_count = 0;
  let failed_count = 0;

  for (const res of results) {
    if (res.sent) {
      sent_count += 1;
    } else if (res.skipped) {
      skipped_count += 1;
    } else {
      failed_count += 1;
    }
  }

  return {
    eligible_count: results.length,
    sent_count,
    skipped_count,
    failed_count,
  };
}

export async function bulkResendRecipientConsentEmails(): Promise<BulkEmailSummary> {
  const store = getBackendStore();
  const targets = await store.listPendingConsentEmailTargets();

  if (targets.length === 0) {
    return {
      eligible_count: 0,
      sent_count: 0,
      skipped_count: 0,
      failed_count: 0,
    };
  }

  if (!isEmailSenderConfigured(getEmailSender())) {
    return {
      eligible_count: targets.length,
      sent_count: 0,
      skipped_count: targets.length,
      failed_count: 0,
    };
  }

  const results = await dispatchInBatches(targets, async (target) => {
    try {
      return await issueAndSendRecipientConsent(target.id);
    } catch {
      return { sent: false };
    }
  });

  return summarizeEmailResults(results);
}

export async function bulkSendRecipientRevealEmails(): Promise<BulkEmailSummary> {
  const { revealed } = getRevealStatus();
  if (!revealed) {
    throw new ServerApiError({
      status: 409,
      code: "CONFLICT",
      message:
        "Chưa đến thời điểm công bố (00:00 ngày 24/12/2026 GMT+7) nên chưa thể gửi email công bố.",
    });
  }

  const store = getBackendStore();
  const targets = await store.listRevealEmailTargets();

  if (targets.length === 0) {
    return {
      eligible_count: 0,
      sent_count: 0,
      skipped_count: 0,
      failed_count: 0,
    };
  }

  const sender = getEmailSender();
  if (!isEmailSenderConfigured(sender) || !sender.sendRecipientRevealEmail) {
    return {
      eligible_count: targets.length,
      sent_count: 0,
      skipped_count: targets.length,
      failed_count: 0,
    };
  }

  const sendRevealEmail = sender.sendRecipientRevealEmail.bind(sender);
  const env = getServerEnv();
  const wallUrl = `${env.appBaseUrl}/wall`;

  const results = await dispatchInBatches(targets, async (target) => {
    try {
      const consentUrl =
        target.recipient_consent_status === "pending"
          ? buildConsentVerificationUrl(
              await createConsentTokenForWish(target.id),
            )
          : null;

      const senderRealName = target.sender_consent_reveal
        ? target.sender_real_name
        : null;

      return await sendRevealEmail({
        to: target.recipient_email,
        wallUrl,
        wishTitle: target.title,
        wishMessage: target.message,
        senderNickname: target.sender_nickname,
        senderRealName,
        recipientNickname: target.recipient_nickname,
        consentUrl,
      });
    } catch (err) {
      const errorName = err instanceof Error ? err.name : "UnknownError";
      console.error(`[EMAIL_ERROR] Failed sending reveal email (${errorName})`);
      return { sent: false };
    }
  });

  return summarizeEmailResults(results);
}
