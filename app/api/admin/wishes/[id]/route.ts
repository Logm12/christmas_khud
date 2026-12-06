import type { NextRequest } from "next/server";
import {
  toWishId,
  type AdminWishModerationResponse,
} from "@/shared/contracts";
import { applyRefreshedAdminCookie, requireAdmin } from "@/lib/server/auth";
import { issueAndSendRecipientConsent } from "@/lib/server/consent";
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
  adminWishModerationBodySchema,
  uuidParamSchema,
} from "@/lib/server/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    assertValidOrigin(request);
    const admin = await requireAdmin(request);

    const { id } = await context.params;
    const parsedId = uuidParamSchema.safeParse(id);
    if (!parsedId.success) {
      throw zodToApiError(parsedId.error, 400);
    }

    const rawBody = await parseJsonBody(request);
    const parsedBody = adminWishModerationBodySchema.safeParse(rawBody);
    if (!parsedBody.success) {
      throw zodToApiError(parsedBody.error, 422);
    }

    const store = getBackendStore();
    const result = await store.moderateWish({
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

    if (result.result_code === "CONFLICT" || !result.new_status) {
      throw new ServerApiError({
        status: 409,
        code: "CONFLICT",
        message:
          "Không thể thực hiện thao tác này với trạng thái hiện tại của lời chúc.",
      });
    }

    if (parsedBody.data.action === "approve") {
      await issueAndSendRecipientConsent(parsedId.data);
    }

    const payload: AdminWishModerationResponse = {
      id: toWishId(parsedId.data),
      status: result.new_status,
    };

    const response = jsonNoStore(payload, { status: 200 });
    return applyRefreshedAdminCookie(response, admin);
  } catch (error) {
    return handleRouteError(error);
  }
}
