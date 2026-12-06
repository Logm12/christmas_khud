import type { NextRequest } from "next/server";
import type { CreateReportResponse } from "@/shared/contracts";
import { assertValidOrigin } from "@/lib/server/csrf";
import { getServerEnv } from "@/lib/server/env";
import {
  handleRouteError,
  jsonNoStore,
  parseJsonBody,
  ServerApiError,
  zodToApiError,
} from "@/lib/server/errors";
import { hashCanonicalPayload } from "@/lib/server/hash";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { getBackendStore } from "@/lib/server/store";
import {
  createReportBodySchema,
  idempotencyKeyHeaderSchema,
  uuidParamSchema,
} from "@/lib/server/validation";
import {
  attachVisitorCookie,
  getHashedClientIp,
  getOrCreateVisitorContext,
} from "@/lib/server/visitor";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    assertValidOrigin(request);

    const { id } = await context.params;
    const parsedId = uuidParamSchema.safeParse(id);
    if (!parsedId.success) {
      throw zodToApiError(parsedId.error, 400);
    }

    const rawIdempotencyKey = request.headers.get("idempotency-key");
    const parsedKey = idempotencyKeyHeaderSchema.safeParse(rawIdempotencyKey);
    if (!parsedKey.success) {
      throw new ServerApiError({
        status: 400,
        code: "VALIDATION_ERROR",
        message:
          parsedKey.error.issues[0]?.message ??
          "Thiếu hoặc sai định dạng header Idempotency-Key.",
        field: "idempotency-key",
      });
    }

    const visitor = getOrCreateVisitorContext(request);
    const ipHash = getHashedClientIp(request);
    const env = getServerEnv();

    await enforceRateLimit({
      scope: "report_submit_visitor",
      subjectKey: visitor.visitorHash,
      maxRequests: env.rateLimits.reportsMax,
      windowSeconds: env.rateLimits.reportsWindowSec,
    });
    await enforceRateLimit({
      scope: "report_submit_ip",
      subjectKey: ipHash,
      maxRequests: env.rateLimits.reportsMax * 3,
      windowSeconds: env.rateLimits.reportsWindowSec,
    });

    const rawBody = await parseJsonBody(request);
    const parsedBody = createReportBodySchema.safeParse(rawBody);
    if (!parsedBody.success) {
      throw zodToApiError(parsedBody.error, 422);
    }

    const reportData = parsedBody.data;
    const requestHash = hashCanonicalPayload({
      wish_id: parsedId.data,
      reason: reportData.reason,
      details: reportData.details,
    });

    const store = getBackendStore();
    const result = await store.createReport({
      wish_id: parsedId.data,
      reason: reportData.reason,
      details: reportData.details,
      reporter_hash: visitor.visitorHash,
      idempotency_key: parsedKey.data,
      idempotency_request_hash: requestHash,
    });

    if (result.outcome === "wish_not_found") {
      throw new ServerApiError({
        status: 404,
        code: "NOT_FOUND",
        message: "Không tìm thấy lời chúc để báo cáo.",
      });
    }

    if (result.outcome === "idempotency_conflict") {
      throw new ServerApiError({
        status: 409,
        code: "CONFLICT",
        message:
          "Idempotency-Key này đã được sử dụng cho một báo cáo khác.",
        field: "idempotency-key",
      });
    }

    if (result.outcome === "duplicate_open_report") {
      throw new ServerApiError({
        status: 409,
        code: "CONFLICT",
        message: "Bạn đã gửi báo cáo cho lời chúc này và đang chờ xử lý.",
      });
    }

    const payload: CreateReportResponse = {
      status: "received",
    };

    const response = jsonNoStore(payload, { status: 201 });
    return attachVisitorCookie(response, visitor);
  } catch (error) {
    return handleRouteError(error);
  }
}
