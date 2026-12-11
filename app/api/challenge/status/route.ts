import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  attachChallengeOwnerCookie,
  getOrCreateChallengeOwner,
  readChallengeOwnerHash,
} from "@/lib/server/challenge-session";
import { getChallengeStore } from "@/lib/server/challenge-store";
import { assertValidOrigin } from "@/lib/server/csrf";
import {
  handleRouteError,
  jsonNoStore,
  parseJsonBody,
  ServerApiError,
  zodToApiError,
} from "@/lib/server/errors";

const recoverSchema = z.object({
  receipt_code: z.string().trim().min(6).max(32),
  recovery_secret: z.string().trim().min(8).max(64),
});

export async function GET(request: NextRequest) {
  try {
    void request.headers.get("accept");
    const ownerHash = readChallengeOwnerHash(request);
    if (!ownerHash) {
      return jsonNoStore({ found: false }, { status: 200 });
    }
    const store = getChallengeStore();
    const draft = await store.getDraftByOwner(ownerHash);
    if (!draft) {
      return jsonNoStore({ found: false }, { status: 200 });
    }
    return jsonNoStore({ found: true, draft }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertValidOrigin(request);
    const raw = await parseJsonBody(request);
    const parsed = recoverSchema.safeParse(raw);
    if (!parsed.success) {
      throw zodToApiError(parsed.error, 422);
    }

    const newOwner = getOrCreateChallengeOwner(request);
    const store = getChallengeStore();
    const recovered = await store.recoverOwnership({
      receiptCode: parsed.data.receipt_code,
      recoverySecret: parsed.data.recovery_secret,
      newOwnerTokenHash: newOwner.ownerTokenHash,
    });

    if (!recovered) {
      throw new ServerApiError({
        status: 404,
        code: "NOT_FOUND",
        message: "Mã biên nhận hoặc mã khôi phục không đúng.",
      });
    }

    return attachChallengeOwnerCookie(
      jsonNoStore({ found: true, draft: recovered }, { status: 200 }),
      newOwner,
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
