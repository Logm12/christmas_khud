import "server-only";
import { getServerEnv } from "./env";

export interface RecipientConsentEmailPayload {
  to: string;
  consentUrl: string;
  wishTitle: string;
  senderNickname: string;
  recipientNickname: string;
  revealAtIso: string;
}

export interface RecipientRevealEmailPayload {
  to: string;
  wallUrl: string;
  wishTitle: string;
  wishMessage: string;
  senderNickname: string;
  senderRealName: string | null;
  recipientNickname: string;
  consentUrl: string | null;
}

export interface EmailSendResult {
  sent: boolean;
  skipped?: boolean;
}

export interface EmailContent {
  subject: string;
  text: string;
  html: string;
}

export interface EmailSender {
  isConfigured?(): boolean;
  sendRecipientConsentEmail(
    payload: RecipientConsentEmailPayload,
  ): Promise<EmailSendResult>;
  sendRecipientRevealEmail?(
    payload: RecipientRevealEmailPayload,
  ): Promise<EmailSendResult>;
}

/**
 * Treats test doubles without `isConfigured` as configured so existing tests keep working,
 * while production senders explicitly report whether API credentials are present.
 */
export function isEmailSenderConfigured(sender: EmailSender): boolean {
  return sender.isConfigured ? sender.isConfigured() : true;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatVietnamRevealLabel(revealAtIso: string): string {
  try {
    const date = new Date(revealAtIso);
    if (Number.isNaN(date.getTime())) {
      return "00:00 ngày 24/12/2026 (GMT+7)";
    }
    const formatted = new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour12: false,
    }).format(date);
    return `${formatted} (GMT+7)`;
  } catch {
    return "00:00 ngày 24/12/2026 (GMT+7)";
  }
}

function formatSenderDisplay(
  senderNickname: string,
  senderRealName: string | null,
): string {
  const real = senderRealName?.trim();
  return real ? `${senderNickname} (${real})` : senderNickname;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfterMs(headerValue: string | null): number {
  if (process.env.NODE_ENV === "test") return 0;
  if (!headerValue) return 1000;
  const seconds = Number.parseFloat(headerValue);
  if (!Number.isFinite(seconds) || seconds <= 0) return 1000;
  return Math.min(Math.round(seconds * 1000), 1500);
}

export function buildRecipientConsentEmailContent(
  payload: Omit<RecipientConsentEmailPayload, "to">,
): EmailContent {
  const revealLabel = formatVietnamRevealLabel(payload.revealAtIso);
  const subject =
    "[VNU-IS Winter Lights 2026] Xác nhận hiển thị tên vào đêm Giáng sinh / Confirm Name Reveal for Christmas";

  const text = [
    `Xin chào ${payload.recipientNickname},`,
    "",
    `Một lời chúc Giáng sinh mang tên "${payload.wishTitle}" từ biệt danh "${payload.senderNickname}" vừa được duyệt lên Bức tường điều ước VNU-IS Winter Lights 2026.`,
    "",
    `Bạn có đồng ý cho phép hiển thị tên thật của bạn khi đến thời điểm Giáng sinh (${revealLabel}) không?`,
    `Lưu ý quan trọng: Dù bạn xác nhận ngay bây giờ, tên thật của cả hai phía VẪN CHỈ được hé lộ khi đồng hồ điểm ${revealLabel}. Trước thời điểm đó, bức tường chỉ hiển thị biệt danh.`,
    "",
    `Xác nhận hoặc từ chối tại: ${payload.consentUrl}`,
    "",
    "---",
    "",
    `Hello ${payload.recipientNickname},`,
    "",
    `A Christmas wish titled "${payload.wishTitle}" from "${payload.senderNickname}" has been published on VNU-IS Winter Lights 2026.`,
    "",
    `Would you like to allow your real name to be revealed at Christmas (${revealLabel})?`,
    `Important: Even if you confirm now, real names remain hidden and are ONLY revealed at ${revealLabel}. Until then, only nicknames are shown.`,
    "",
    `Confirm or decline here: ${payload.consentUrl}`,
  ].join("\n");

  const safeRecipient = escapeHtml(payload.recipientNickname);
  const safeSender = escapeHtml(payload.senderNickname);
  const safeTitle = escapeHtml(payload.wishTitle);
  const safeUrl = escapeHtml(payload.consentUrl);
  const safeReveal = escapeHtml(revealLabel);

  const html = `<!doctype html>
<html lang="vi">
  <body style="margin:0;padding:24px;background:#FFFAF8;color:#392437;font-family:Arial,Helvetica,sans-serif;line-height:1.6;">
    <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #F0CBD8;border-radius:16px;padding:28px;">
      <p style="margin:0 0 8px;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#942347;font-weight:700;">
        VNU-IS Winter Lights 2026
      </p>
      <h1 style="margin:0 0 16px;font-size:20px;color:#392437;">
        Xác nhận hiển thị tên vào đêm Giáng sinh
      </h1>
      <p style="margin:0 0 12px;">Xin chào <strong>${safeRecipient}</strong>,</p>
      <p style="margin:0 0 12px;">
        Một lời chúc mang tiêu đề <strong>"${safeTitle}"</strong> từ biệt danh <strong>${safeSender}</strong> vừa được duyệt trên Bức tường điều ước.
      </p>
      <p style="margin:0 0 16px;padding:12px 14px;background:#FFF4EE;border-radius:10px;border:1px solid #F0CBD8;">
        <strong>Lưu ý quan trọng:</strong> Dù bạn xác nhận ngay bây giờ, tên thật của cả hai phía vẫn chỉ được hiển thị từ <strong>${safeReveal}</strong>. Trước mốc đó, hệ thống chỉ hiển thị biệt danh.
      </p>
      <p style="margin:20px 0;">
        <a href="${safeUrl}" style="display:inline-block;padding:12px 22px;background:#942347;color:#FFFFFF;text-decoration:none;border-radius:999px;font-weight:700;">
          Mở trang xác nhận / Open Verification
        </a>
      </p>
      <hr style="border:none;border-top:1px solid #F0CBD8;margin:20px 0;" />
      <p style="margin:0 0 8px;font-size:14px;">
        <strong>English:</strong> A wish titled "${safeTitle}" from "${safeSender}" has been approved. If you confirm, your real name will only be revealed from <strong>${safeReveal}</strong> (nicknames only before Christmas).
      </p>
      <p style="margin:8px 0 0;font-size:12px;color:#6E516A;word-break:break-all;">
        ${safeUrl}
      </p>
    </div>
  </body>
</html>`;

  return { subject, text, html };
}

/**
 * Builds bilingual post-reveal notification email sent strictly after REVEAL_AT_ISO.
 * Never includes `recipient_real_name` (only nickname + optional consent link if still pending).
 */
export function buildRecipientRevealEmailContent(
  payload: Omit<RecipientRevealEmailPayload, "to">,
): EmailContent {
  const senderDisplay = formatSenderDisplay(
    payload.senderNickname,
    payload.senderRealName,
  );
  const subject =
    "[VNU-IS Winter Lights 2026] Đã đến giờ hé lộ lời chúc Giáng sinh / Your Christmas Wish Has Been Revealed";

  const textParts = [
    `Xin chào ${payload.recipientNickname},`,
    "",
    `Đã đến thời điểm công bố của VNU-IS Winter Lights 2026. Bạn có một lời chúc Giáng sinh từ ${senderDisplay}:`,
    "",
    `Tiêu đề: "${payload.wishTitle}"`,
    payload.wishMessage,
    "",
    `Xem trên Bức tường điều ước: ${payload.wallUrl}`,
  ];

  if (payload.consentUrl) {
    textParts.push(
      "",
      "Nếu bạn muốn hiển thị tên thật của mình bên cạnh biệt danh trên Bức tường điều ước, vui lòng xác nhận hoặc từ chối tại liên kết sau:",
      payload.consentUrl,
    );
  }

  textParts.push(
    "",
    "---",
    "",
    `Hello ${payload.recipientNickname},`,
    "",
    `The VNU-IS Winter Lights 2026 reveal is now live. You received a Christmas wish from ${senderDisplay}:`,
    "",
    `Title: "${payload.wishTitle}"`,
    payload.wishMessage,
    "",
    `View on the Wish Wall: ${payload.wallUrl}`,
  );

  if (payload.consentUrl) {
    textParts.push(
      "",
      "If you would like your real name to be displayed alongside your nickname on the Wish Wall, please confirm or decline here:",
      payload.consentUrl,
    );
  }

  const safeRecipient = escapeHtml(payload.recipientNickname);
  const safeSenderDisplay = escapeHtml(senderDisplay);
  const safeTitle = escapeHtml(payload.wishTitle);
  const safeMessageHtml = escapeHtml(payload.wishMessage).replace(
    /\r?\n/g,
    "<br />",
  );
  const safeWallUrl = escapeHtml(payload.wallUrl);
  const safeConsentUrl = payload.consentUrl
    ? escapeHtml(payload.consentUrl)
    : null;

  const consentSectionHtml = safeConsentUrl
    ? `<div style="margin:20px 0 0;padding:14px 16px;background:#FFF4EE;border-radius:12px;border:1px solid #F0CBD8;">
        <p style="margin:0 0 10px;font-size:14px;">
          Bạn có muốn công khai tên thật của mình bên cạnh biệt danh trên Bức tường điều ước không?
        </p>
        <p style="margin:0 0 8px;">
          <a href="${safeConsentUrl}" style="display:inline-block;padding:10px 18px;background:#FFFFFF;color:#942347;border:1px solid #942347;text-decoration:none;border-radius:999px;font-weight:700;font-size:14px;">
            Xác nhận hiển thị tên / Confirm Name Reveal
          </a>
        </p>
        <p style="margin:8px 0 0;font-size:12px;color:#6E516A;word-break:break-all;">
          ${safeConsentUrl}
        </p>
      </div>`
    : "";

  const html = `<!doctype html>
<html lang="vi">
  <body style="margin:0;padding:24px;background:#FFFAF8;color:#392437;font-family:Arial,Helvetica,sans-serif;line-height:1.6;">
    <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #F0CBD8;border-radius:16px;padding:28px;">
      <p style="margin:0 0 8px;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#942347;font-weight:700;">
        VNU-IS Winter Lights 2026
      </p>
      <h1 style="margin:0 0 16px;font-size:20px;color:#392437;">
        Đã đến giờ hé lộ lời chúc Giáng sinh
      </h1>
      <p style="margin:0 0 12px;">Xin chào <strong>${safeRecipient}</strong>,</p>
      <p style="margin:0 0 12px;">
        Bạn có một lời chúc Giáng sinh từ <strong>${safeSenderDisplay}</strong> trên Bức tường điều ước:
      </p>
      <div style="margin:0 0 18px;padding:16px;background:#FFFAF8;border-radius:12px;border:1px solid #F0CBD8;">
        <p style="margin:0 0 8px;font-size:16px;font-weight:700;color:#392437;">${safeTitle}</p>
        <p style="margin:0;font-size:14px;color:#392437;">${safeMessageHtml}</p>
      </div>
      <p style="margin:20px 0;">
        <a href="${safeWallUrl}" style="display:inline-block;padding:12px 22px;background:#942347;color:#FFFFFF;text-decoration:none;border-radius:999px;font-weight:700;">
          Xem Bức tường điều ước / View Wish Wall
        </a>
      </p>
      ${consentSectionHtml}
      <hr style="border:none;border-top:1px solid #F0CBD8;margin:20px 0;" />
      <p style="margin:0;font-size:13px;color:#6E516A;">
        <strong>English:</strong> Your Christmas wish "${safeTitle}" from <strong>${safeSenderDisplay}</strong> is now live on the Wish Wall.${safeConsentUrl ? " Use the verification button above if you want your real name shown alongside your nickname." : ""}
      </p>
    </div>
  </body>
</html>`;

  return { subject, text: textParts.join("\n"), html };
}

class ResendEmailSender implements EmailSender {
  isConfigured(): boolean {
    const env = getServerEnv();
    return Boolean(env.resendApiKey && env.emailFrom);
  }

  private async postEmail(
    to: string,
    content: EmailContent,
  ): Promise<EmailSendResult> {
    const env = getServerEnv();
    if (!env.resendApiKey || !env.emailFrom) {
      return { sent: false, skipped: true };
    }

    const requestBody = JSON.stringify({
      from: env.emailFrom,
      to: [to],
      subject: content.subject,
      text: content.text,
      html: content.html,
    });

    const headers = {
      Authorization: `Bearer ${env.resendApiKey}`,
      "Content-Type": "application/json",
    };

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers,
        body: requestBody,
      });

      if (response.ok) {
        return { sent: true };
      }

      if (response.status === 429 && attempt === 0) {
        const waitMs = parseRetryAfterMs(response.headers.get("retry-after"));
        if (waitMs > 0) {
          await sleep(waitMs);
        }
        continue;
      }

      console.error(`[EMAIL_ERROR] Resend responded with HTTP ${response.status}`);
      return { sent: false };
    }

    return { sent: false };
  }

  async sendRecipientConsentEmail(
    payload: RecipientConsentEmailPayload,
  ): Promise<EmailSendResult> {
    return this.postEmail(payload.to, buildRecipientConsentEmailContent(payload));
  }

  async sendRecipientRevealEmail(
    payload: RecipientRevealEmailPayload,
  ): Promise<EmailSendResult> {
    return this.postEmail(payload.to, buildRecipientRevealEmailContent(payload));
  }
}

const defaultEmailSender: EmailSender = new ResendEmailSender();
let testEmailSenderOverride: EmailSender | null = null;

export function getEmailSender(): EmailSender {
  if (testEmailSenderOverride && process.env.NODE_ENV === "test") {
    return testEmailSenderOverride;
  }
  return defaultEmailSender;
}

export function setEmailSenderForTesting(sender: EmailSender | null): void {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("setEmailSenderForTesting may only be called in test mode.");
  }
  testEmailSenderOverride = sender;
}
