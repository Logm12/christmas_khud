import type { NextRequest } from "next/server";
import { z } from "zod";
import { CHALLENGE_LIMITS } from "@/shared/contracts";
import { applyRefreshedAdminCookie, requireAdmin } from "@/lib/server/auth";
import { getChallengeStore } from "@/lib/server/challenge-store";
import { assertValidOrigin } from "@/lib/server/csrf";
import {
  handleRouteError,
  jsonNoStore,
  parseJsonBody,
  ServerApiError,
  zodToApiError,
} from "@/lib/server/errors";
import { getBackendStore } from "@/lib/server/store";

const reviewSchema = z.object({
  action: z.enum(["APPROVE", "NEEDS_REVISION", "REJECT"]),
  version: z.number().int().min(1),
  note: z
    .string()
    .trim()
    .max(CHALLENGE_LIMITS.reviewNoteMaxChars)
    .optional(),
  revision_slots: z.array(z.enum(["M01", "M02", "M03", "M04"])).optional(),
  identity_verified: z.boolean().optional(),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdmin(request);
    const { id } = await context.params;
    const store = getChallengeStore();
    const detail = await store.getAdminSubmissionDetail(id);
    if (!detail) {
      throw new ServerApiError({
        status: 404,
        code: "NOT_FOUND",
        message: "Không tìm thấy hồ sơ minh chứng.",
      });
    }
    return applyRefreshedAdminCookie(jsonNoStore(detail, { status: 200 }), admin);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertValidOrigin(request);
    const admin = await requireAdmin(request);
    const { id } = await context.params;

    const raw = await parseJsonBody(request);
    const parsed = reviewSchema.safeParse(raw);
    if (!parsed.success) {
      throw zodToApiError(parsed.error, 422);
    }

    const store = getChallengeStore();
    const result = await store.reviewSubmission({
      submissionId: id,
      actorId: admin.authUserId,
      input: parsed.data,
    });

    if (result.outcome === "not_found") {
      throw new ServerApiError({
        status: 404,
        code: "NOT_FOUND",
        message: "Không tìm thấy hồ sơ minh chứng.",
      });
    }
    if (result.outcome === "conflict") {
      throw new ServerApiError({
        status: 409,
        code: "CONFLICT",
        message: result.message,
      });
    }
    if (result.outcome === "validation_error") {
      throw new ServerApiError({
        status: 422,
        code: "VALIDATION_ERROR",
        message: result.message,
      });
    }

    await getBackendStore().writeAuditLog({
      actorId: admin.authUserId,
      action: `CHALLENGE_${parsed.data.action}`,
      targetType: "challenge_submission",
      targetId: id,
      metadata: {
        version: result.detail.version,
        identity_verified: Boolean(parsed.data.identity_verified),
      },
    });

    return applyRefreshedAdminCookie(
      jsonNoStore(result.detail, { status: 200 }),
      admin,
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
