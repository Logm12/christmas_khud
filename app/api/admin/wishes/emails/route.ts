import type { NextRequest } from "next/server";
import type { AdminBulkEmailResponse } from "@/shared/contracts";
import { applyRefreshedAdminCookie, requireAdmin } from "@/lib/server/auth";
import { assertValidOrigin } from "@/lib/server/csrf";
import { getServerEnv } from "@/lib/server/env";
import {
  handleRouteError,
  jsonNoStore,
  parseJsonBody,
  zodToApiError,
} from "@/lib/server/errors";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import {
  bulkResendRecipientConsentEmails,
  bulkSendRecipientRevealEmails,
} from "@/lib/server/recipient-emails";
import { getBackendStore } from "@/lib/server/store";
import { adminBulkEmailBodySchema } from "@/lib/server/validation";
import { getHashedClientIp } from "@/lib/server/visitor";

export async function POST(request: NextRequest) {
  try {
    assertValidOrigin(request);
    const admin = await requireAdmin(request);

    const env = getServerEnv();
    const ipHash = getHashedClientIp(request);
    await enforceRateLimit({
      scope: "admin_bulk_email_ip",
      subjectKey: ipHash,
      maxRequests: env.rateLimits.consentMax,
      windowSeconds: env.rateLimits.consentWindowSec,
    });

    const rawBody = await parseJsonBody(request);
    const parsedBody = adminBulkEmailBodySchema.safeParse(rawBody);
    if (!parsedBody.success) {
      throw zodToApiError(parsedBody.error, 422);
    }

    const { kind } = parsedBody.data;
    const summary =
      kind === "resend_consent"
        ? await bulkResendRecipientConsentEmails()
        : await bulkSendRecipientRevealEmails();

    const store = getBackendStore();
    await store.writeAuditLog({
      actorId: admin.authUserId,
      action:
        kind === "resend_consent"
          ? "wish.bulk_resend_consent"
          : "wish.bulk_reveal_notification",
      targetType: "wish",
      targetId: null,
      metadata: {
        eligible_count: summary.eligible_count,
        sent_count: summary.sent_count,
        skipped_count: summary.skipped_count,
        failed_count: summary.failed_count,
      },
    });

    const payload: AdminBulkEmailResponse = {
      kind,
      ...summary,
    };

    const response = jsonNoStore(payload, { status: 200 });
    return applyRefreshedAdminCookie(response, admin);
  } catch (error) {
    return handleRouteError(error);
  }
}
