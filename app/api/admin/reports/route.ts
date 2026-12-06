import type { NextRequest } from "next/server";
import type { AdminReportListResponse } from "@/shared/contracts";
import { applyRefreshedAdminCookie, requireAdmin } from "@/lib/server/auth";
import {
  handleRouteError,
  jsonNoStore,
  zodToApiError,
} from "@/lib/server/errors";
import { decodeCursor } from "@/lib/server/projection";
import { getBackendStore } from "@/lib/server/store";
import { paginationQuerySchema } from "@/lib/server/validation";

export async function GET(request: NextRequest) {
  try {
    const admin = await requireAdmin(request);

    const searchParams = request.nextUrl.searchParams;
    const parsedQuery = paginationQuerySchema.safeParse({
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
    const { items, nextCursor } = await store.listOpenReportedWishes({
      limit: parsedQuery.data.limit,
      cursor: decodedCursor,
    });

    const payload: AdminReportListResponse = {
      items,
      next_cursor: nextCursor,
    };

    const response = jsonNoStore(payload, { status: 200 });
    return applyRefreshedAdminCookie(response, admin);
  } catch (error) {
    return handleRouteError(error);
  }
}
