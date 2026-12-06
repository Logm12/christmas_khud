import type { NextRequest } from "next/server";
import type { LikeWishResponse } from "@/shared/contracts";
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
import {
  attachVisitorCookie,
  getOrCreateVisitorContext,
} from "@/lib/server/visitor";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function handleLikeMutation(
  request: NextRequest,
  context: RouteContext,
  action: "put" | "delete",
) {
  try {
    assertValidOrigin(request);

    const { id } = await context.params;
    const parsedId = uuidParamSchema.safeParse(id);
    if (!parsedId.success) {
      throw zodToApiError(parsedId.error, 400);
    }

    const visitor = getOrCreateVisitorContext(request);
    const env = getServerEnv();

    await enforceRateLimit({
      scope: "like_action_visitor",
      subjectKey: visitor.visitorHash,
      maxRequests: env.rateLimits.likesMax,
      windowSeconds: env.rateLimits.likesWindowSec,
    });

    const store = getBackendStore();
    const result =
      action === "put"
        ? await store.putLike(parsedId.data, visitor.visitorHash)
        : await store.deleteLike(parsedId.data, visitor.visitorHash);

    if (!result.found) {
      throw new ServerApiError({
        status: 404,
        code: "NOT_FOUND",
        message: "Không tìm thấy lời chúc.",
      });
    }

    const payload: LikeWishResponse = {
      liked: result.liked,
      like_count: result.like_count,
    };

    const response = jsonNoStore(payload, { status: 200 });
    return attachVisitorCookie(response, visitor);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  return handleLikeMutation(request, context, "put");
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return handleLikeMutation(request, context, "delete");
}
