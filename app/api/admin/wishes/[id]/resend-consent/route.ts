import type { NextRequest } from "next/server";
import type { AdminResendConsentResponse } from "@/shared/contracts";
import { applyRefreshedAdminCookie, requireAdmin } from "@/lib/server/auth";
import { issueAndSendRecipientConsent } from "@/lib/server/consent";
import { assertValidOrigin } from "@/lib/server/csrf";
import { getServerEnv } from "@/lib/server/env";
import {
  handleRouteError,
  jsonNoStore,
  ServerApiError,
  zodToApiError,
} from "@/lib/server/errors";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { getBackendStore } from "@/lib/server/store";
import { uuidParamSchema } from "@/lib/server/validation";
import { getHashedClientIp } from "@/lib/server/visitor";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    assertValidOrigin(request);
    const admin = await requireAdmin(request);

    const { id } = await context.params;
    const parsedId = uuidParamSchema.safeParse(id);
    if (!parsedId.success) {
      throw zodToApiError(parsedId.error, 400);
    }

    const env = getServerEnv();
    const ipHash = getHashedClientIp(request);
    await enforceRateLimit({
      scope: "admin_resend_consent_ip",
      subjectKey: ipHash,
      maxRequests: env.rateLimits.consentMax,
      windowSeconds: env.rateLimits.consentWindowSec,
    });

    const store = getBackendStore();
    const target = await store.getWishConsentEmailTarget(parsedId.data);
    if (!target || target.status === "deleted") {
      throw new ServerApiError({
        status: 404,
        code: "NOT_FOUND",
        message: "Không tìm thấy lời chúc.",
      });
    }

    if (
      target.status !== "approved" ||
      !target.recipient_email ||
      target.recipient_consent_status !== "pending"
    ) {
      throw new ServerApiError({
        status: 409,
        code: "CONFLICT",
        message:
          "Lời chúc chưa được duyệt, không có email người nhận hoặc đã hoàn tất xác nhận.",
      });
    }

    const result = await issueAndSendRecipientConsent(parsedId.data);

    await store.writeAuditLog({
      actorId: admin.authUserId,
      action: "wish.resend_consent",
      targetType: "wish",
      targetId: parsedId.data,
      metadata: {
        sent: result.sent,
        skipped: Boolean(result.skipped),
      },
    });

    const payload: AdminResendConsentResponse = {
      sent: result.sent,
      ...(result.skipped !== undefined ? { skipped: result.skipped } : {}),
    };

    const response = jsonNoStore(payload, { status: 200 });
    return applyRefreshedAdminCookie(response, admin);
  } catch (error) {
    return handleRouteError(error);
  }
}
