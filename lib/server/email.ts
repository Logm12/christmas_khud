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

export interface EmailSendResult {
  sent: boolean;
  skipped?: boolean;
}

export interface EmailSender {
  sendRecipientConsentEmail(
    payload: RecipientConsentEmailPayload,
  ): Promise<EmailSendResult>;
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

export function buildRecipientConsentEmailContent(
  payload: Omit<RecipientConsentEmailPayload, "to">,
): { subject: string; text: string; html: string } {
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

class ResendEmailSender implements EmailSender {
  async sendRecipientConsentEmail(
    payload: RecipientConsentEmailPayload,
  ): Promise<EmailSendResult> {
    const env = getServerEnv();
    if (!env.resendApiKey || !env.emailFrom) {
      return { sent: false, skipped: true };
    }

    const { subject, text, html } = buildRecipientConsentEmailContent(payload);

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.emailFrom,
        to: [payload.to],
        subject,
        text,
        html,
      }),
    });

    if (!response.ok) {
      console.error(`[EMAIL_ERROR] Resend responded with HTTP ${response.status}`);
      return { sent: false };
    }

    return { sent: true };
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
