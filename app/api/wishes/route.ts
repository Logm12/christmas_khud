import type { NextRequest } from "next/server";
import {
  toWishId,
  type CreateWishResponse,
  type WishListResponse,
} from "@/shared/contracts";
import {
  attachChallengeOwnerCookie,
  getOrCreateChallengeOwner,
} from "@/lib/server/challenge-session";
import { getChallengeStore } from "@/lib/server/challenge-store";
import { getRevealStatus } from "@/lib/server/clock";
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
import { checkWishModeration } from "@/lib/server/keyword-filter";
import {
  decodeCursor,
  encodeCursor,
  toPublicWish,
} from "@/lib/server/projection";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { getBackendStore } from "@/lib/server/store";
import {
  createWishBodySchema,
  idempotencyKeyHeaderSchema,
  paginationQuerySchema,
} from "@/lib/server/validation";
import {
  attachVisitorCookie,
  getHashedClientIp,
  getOrCreateVisitorContext,
  readVisitorHash,
} from "@/lib/server/visitor";

export async function GET(request: NextRequest) {
  try {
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

    const env = getServerEnv();
    const { revealed } = getRevealStatus();
    const store = getBackendStore();

    const { rows, hasMore } = await store.listApprovedWishes({
      limit: parsedQuery.data.limit,
      cursor: decodedCursor,
      includeRealNames: revealed,
    });

    const visitorHash = readVisitorHash(request);
    const likedIds =
      visitorHash && rows.length > 0
        ? await store.getLikedWishIds(
            visitorHash,
            rows.map((row) => row.id),
          )
        : new Set<string>();

    const items = rows.map((row) =>
      toPublicWish(row, {
        revealed,
        revealRecipientEnabled: env.revealRecipientEnabled,
        liked: likedIds.has(row.id),
      }),
    );

    const lastItem = items[items.length - 1];
    const nextCursor =
      hasMore && lastItem
        ? encodeCursor({ ts: lastItem.published_at, id: lastItem.id })
        : null;

    const payload: WishListResponse = {
      items,
      next_cursor: nextCursor,
    };

    return jsonNoStore(payload, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertValidOrigin(request);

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
      scope: "wish_submit_visitor",
      subjectKey: visitor.visitorHash,
      maxRequests: env.rateLimits.wishesMax,
      windowSeconds: env.rateLimits.wishesWindowSec,
    });
    await enforceRateLimit({
      scope: "wish_submit_ip",
      subjectKey: ipHash,
      maxRequests: env.rateLimits.wishesMax * 3,
      windowSeconds: env.rateLimits.wishesWindowSec,
    });

    const rawBody = await parseJsonBody(request);
    const parsedBody = createWishBodySchema.safeParse(rawBody);
    if (!parsedBody.success) {
      throw zodToApiError(parsedBody.error, 422);
    }

    const wishData = parsedBody.data;

    // Neutral keyword & public-text PII moderation (never reveals matched term)
    const moderation = checkWishModeration({
      title: wishData.title,
      message: wishData.message,
      sender_nickname: wishData.sender_nickname,
      sender_real_name: wishData.sender_real_name,
      recipient_nickname: wishData.recipient_nickname,
      recipient_real_name: wishData.recipient_real_name,
    });

    if (moderation.blocked) {
      throw new ServerApiError({
        status: 422,
        code: "CONTENT_BLOCKED",
        message:
          "Nội dung chưa phù hợp với quy tắc cộng đồng hoặc chứa thông tin liên hệ cá nhân. Vui lòng chỉnh sửa và thử lại.",
      });
    }

    const requestHash = hashCanonicalPayload(wishData);
    const store = getBackendStore();

    const created = await store.createWish({
      title: wishData.title,
      message: wishData.message,
      sender_nickname: wishData.sender_nickname,
      sender_real_name: wishData.sender_real_name,
      recipient_nickname: wishData.recipient_nickname,
      recipient_real_name: wishData.recipient_real_name,
      recipient_email: wishData.recipient_email,
      sender_consent_reveal: true,
      recipient_consent_status: wishData.recipient_email
        ? "pending"
        : "not_requested",
      idempotency_key: parsedKey.data,
      idempotency_request_hash: requestHash,
    });

    if (created.outcome === "idempotency_conflict" || !created.id) {
      throw new ServerApiError({
        status: 409,
        code: "CONFLICT",
        message:
          "Idempotency-Key này đã được sử dụng với nội dung lời chúc khác.",
        field: "idempotency-key",
      });
    }

    let challengeOwner: ReturnType<typeof getOrCreateChallengeOwner> | null =
      null;
    try {
      challengeOwner = getOrCreateChallengeOwner(request);
      await getChallengeStore().upsertCompletion({
        ownerTokenHash: challengeOwner.ownerTokenHash,
        mission: "M01",
        actionRef: `M01-${created.id.slice(0, 8).toUpperCase()}`,
        proofStrength: "server_receipt",
        shortAnswer: null,
      });
    } catch {
      // Best-effort: never fail wish submission if Challenge DB migration is pending
      challengeOwner = null;
    }

    const payload: CreateWishResponse = {
      id: toWishId(created.id),
      status: "pending",
    };

    const response = attachVisitorCookie(
      jsonNoStore(payload, { status: 201 }),
      visitor,
    );
    return challengeOwner
      ? attachChallengeOwnerCookie(response, challengeOwner)
      : response;
  } catch (error) {
    return handleRouteError(error);
  }
}
