import type { NextRequest } from "next/server";
import type {
  RecipientConsentLookupResponse,
  RecipientConsentSubmitResponse,
} from "@/shared/contracts";
import { getRevealStatus } from "@/lib/server/clock";
import { hashConsentToken } from "@/lib/server/consent";
import { assertValidOrigin } from "@/lib/server/csrf";
import { getServerEnv } from "@/lib/server/env";
import {
  handleRouteError,
  jsonNoStore,
  parseJsonBody,
  ServerApiError,
  zodToApiError,
} from "@/lib/server/errors";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { getBackendStore } from "@/lib/server/store";
import {
  consentSubmitBodySchema,
  consentTokenSchema,
} from "@/lib/server/validation";
import { getHashedClientIp } from "@/lib/server/visitor";

/**
 * GET /api/consent?token=...
 * Strictly READ-ONLY preview (safe against email link prefetchers).
 * NEVER leaks sender_real_name, recipient_real_name, or recipient_email.
 */
export async function GET(request: NextRequest) {
  try {
    const env = getServerEnv();
    const ipHash = getHashedClientIp(request);

    await enforceRateLimit({
      scope: "consent_lookup_ip",
      subjectKey: ipHash,
      maxRequests: env.rateLimits.consentMax,
      windowSeconds: env.rateLimits.consentWindowSec,
    });

    const rawToken = request.nextUrl.searchParams.get("token");
    const parsedToken = consentTokenSchema.safeParse(rawToken);
    if (!parsedToken.success) {
      throw new ServerApiError({
        status: 404,
        code: "NOT_FOUND",
        message: "Liên kết xác nhận không hợp lệ hoặc không tồn tại.",
      });
    }

    const tokenHash = hashConsentToken(parsedToken.data);
    const store = getBackendStore();
    const lookup = await store.lookupRecipientConsentToken(tokenHash);

    if (
      !lookup.found ||
      !lookup.status ||
      lookup.wish_title === undefined ||
      lookup.sender_nickname === undefined ||
      lookup.recipient_nickname === undefined
    ) {
      throw new ServerApiError({
        status: 404,
        code: "NOT_FOUND",
        message: "Liên kết xác nhận không tồn tại hoặc đã bị hủy.",
      });
    }

    const { revealAt, revealed } = getRevealStatus();
    const payload: RecipientConsentLookupResponse = {
      status: lookup.status,
      wish_title: lookup.wish_title,
      sender_nickname: lookup.sender_nickname,
      recipient_nickname: lookup.recipient_nickname,
      reveal_at: revealAt.toISOString(),
      revealed,
    };

    return jsonNoStore(payload, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}

/**
 * POST /api/consent
 * Applies recipient consent decision (`verify` | `decline`) atomically.
 * NOTE: Confirming only authorizes future reveal starting `reveal_at` (Christmas).
 */
export async function POST(request: NextRequest) {
  try {
    assertValidOrigin(request);

    const env = getServerEnv();
    const ipHash = getHashedClientIp(request);

    await enforceRateLimit({
      scope: "consent_submit_ip",
      subjectKey: ipHash,
      maxRequests: env.rateLimits.consentMax,
      windowSeconds: env.rateLimits.consentWindowSec,
    });

    const rawBody = await parseJsonBody(request);
    const parsedBody = consentSubmitBodySchema.safeParse(rawBody);
    if (!parsedBody.success) {
      throw zodToApiError(parsedBody.error, 422);
    }

    const tokenHash = hashConsentToken(parsedBody.data.token);
    const dbDecision =
      parsedBody.data.decision === "verify" ? "verified" : "declined";

    const store = getBackendStore();
    const result = await store.respondRecipientConsent({
      tokenHash,
      decision: dbDecision,
    });

    if (result.result_code === "NOT_FOUND") {
      throw new ServerApiError({
        status: 404,
        code: "NOT_FOUND",
        message: "Liên kết xác nhận không tồn tại hoặc lời chúc đã bị gỡ.",
      });
    }

    if (result.result_code === "EXPIRED") {
      throw new ServerApiError({
        status: 409,
        code: "CONFLICT",
        message:
          "Liên kết xác nhận đã hết hạn. Vui lòng liên hệ ban tổ chức để được cấp lại.",
      });
    }

    if (
      result.result_code === "ALREADY_USED" ||
      result.result_code === "ALREADY_DECIDED"
    ) {
      throw new ServerApiError({
        status: 409,
        code: "CONFLICT",
        message: "Xác nhận cho lời chúc này đã được ghi nhận trước đó.",
      });
    }

    if (
      result.result_code !== "OK" ||
      (result.consent_status !== "verified" &&
        result.consent_status !== "declined")
    ) {
      throw new ServerApiError({
        status: 400,
        code: "VALIDATION_ERROR",
        message: "Lựa chọn xác nhận không hợp lệ.",
      });
    }

    const { revealAt, revealed } = getRevealStatus();
    const payload: RecipientConsentSubmitResponse = {
      status: result.consent_status,
      reveal_at: revealAt.toISOString(),
      revealed,
    };

    return jsonNoStore(payload, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
