import type { NextRequest } from "next/server";
import {
  toWishId,
  type AdminReportModerationResponse,
} from "@/shared/contracts";
import { applyRefreshedAdminCookie, requireAdmin } from "@/lib/server/auth";
import { assertValidOrigin } from "@/lib/server/csrf";
import {
  handleRouteError,
  jsonNoStore,
  parseJsonBody,
  ServerApiError,
  zodToApiError,
} from "@/lib/server/errors";
import { getBackendStore } from "@/lib/server/store";
import {
  adminReportModerationBodySchema,
  uuidParamSchema,
} from "@/lib/server/validation";

interface RouteContext {
  params: Promise<{ wishId: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    assertValidOrigin(request);
    const admin = await requireAdmin(request);

    const { wishId } = await context.params;
    const parsedId = uuidParamSchema.safeParse(wishId);
    if (!parsedId.success) {
      throw zodToApiError(parsedId.error, 400);
    }

    const rawBody = await parseJsonBody(request);
    const parsedBody = adminReportModerationBodySchema.safeParse(rawBody);
    if (!parsedBody.success) {
      throw zodToApiError(parsedBody.error, 422);
    }

    const store = getBackendStore();
    const result = await store.resolveWishReports({
      wishId: parsedId.data,
      action: parsedBody.data.action,
      actorId: admin.authUserId,
    });

    if (result.result_code === "NOT_FOUND") {
      throw new ServerApiError({
        status: 404,
        code: "NOT_FOUND",
        message: "Không tìm thấy lời chúc.",
      });
    }

    if (result.result_code === "CONFLICT" || !result.status) {
      throw new ServerApiError({
        status: 409,
        code: "CONFLICT",
        message:
          "Lời chúc không còn báo cáo đang mở hoặc không ở trạng thái hợp lệ để xử lý.",
      });
    }

    const payload: AdminReportModerationResponse = {
      wish_id: toWishId(parsedId.data),
      status: result.status,
      resolved_count: result.resolved_count,
    };

    const response = jsonNoStore(payload, { status: 200 });
    return applyRefreshedAdminCookie(response, admin);
  } catch (error) {
    return handleRouteError(error);
  }
}
