import type { NextRequest } from "next/server";
import type {
  AdminWishBulkModerationResponse,
  AdminWishListResponse,
} from "@/shared/contracts";
import { applyRefreshedAdminCookie, requireAdmin } from "@/lib/server/auth";
import { issueAndSendRecipientConsent } from "@/lib/server/consent";
import { assertValidOrigin } from "@/lib/server/csrf";
import {
  handleRouteError,
  jsonNoStore,
  parseJsonBody,
  zodToApiError,
} from "@/lib/server/errors";
import { decodeCursor } from "@/lib/server/projection";
import { getBackendStore } from "@/lib/server/store";
import {
  adminBulkWishModerationBodySchema,
  adminWishesQuerySchema,
} from "@/lib/server/validation";

const CONSENT_EMAIL_BATCH_SIZE = 5;

export async function GET(request: NextRequest) {
  try {
    const admin = await requireAdmin(request);

    const searchParams = request.nextUrl.searchParams;
    const parsedQuery = adminWishesQuerySchema.safeParse({
      status: searchParams.get("status") ?? undefined,
      cursor: searchParams.get("cursor") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    if (!parsedQuery.success) {
      throw zodToApiError(parsedQuery.error, 400);
    }

    const decodedCursor = parsedQuery.data.cursor
      ? decodeCursor(parsedQuery.data.cursor)
      : undefined;

    const store = getBackendStore();
    const { items, nextCursor } = await store.listAdminWishes({
      status: parsedQuery.data.status,
      limit: parsedQuery.data.limit,
      cursor: decodedCursor,
    });

    const payload: AdminWishListResponse = {
      items,
      next_cursor: nextCursor,
    };

    const response = jsonNoStore(payload, { status: 200 });
    return applyRefreshedAdminCookie(response, admin);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    assertValidOrigin(request);
    const admin = await requireAdmin(request);

    const rawBody = await parseJsonBody(request);
    const parsedBody = adminBulkWishModerationBodySchema.safeParse(rawBody);
    if (!parsedBody.success) {
      throw zodToApiError(parsedBody.error, 422);
    }

    const store = getBackendStore();
    const result = await store.bulkModeratePendingWishes({
      action: parsedBody.data.action,
      actorId: admin.authUserId,
    });

    if (parsedBody.data.action === "approve" && result.updated_ids.length > 0) {
      for (
        let i = 0;
        i < result.updated_ids.length;
        i += CONSENT_EMAIL_BATCH_SIZE
      ) {
        const chunk = result.updated_ids.slice(i, i + CONSENT_EMAIL_BATCH_SIZE);
        await Promise.allSettled(
          chunk.map((wishId) => issueAndSendRecipientConsent(wishId)),
        );
      }
    }

    const payload: AdminWishBulkModerationResponse = {
      action: parsedBody.data.action,
      status: result.new_status,
      updated_count: result.updated_ids.length,
    };

    const response = jsonNoStore(payload, { status: 200 });
    return applyRefreshedAdminCookie(response, admin);
  } catch (error) {
    return handleRouteError(error);
  }
}
