import type { NextRequest } from "next/server";
import { z } from "zod";
import { CHALLENGE_LIMITS, isValidShortAnswer } from "@/shared/contracts";
import {
  attachChallengeOwnerCookie,
  getOrCreateChallengeOwner,
} from "@/lib/server/challenge-session";
import { getChallengeStore } from "@/lib/server/challenge-store";
import { assertValidOrigin } from "@/lib/server/csrf";
import { getCampaignEnv } from "@/lib/server/env";
import {
  handleRouteError,
  jsonNoStore,
  parseJsonBody,
  ServerApiError,
  zodToApiError,
} from "@/lib/server/errors";

const completionSchema = z.object({
  mission: z.enum(["M01", "M02", "M03", "M04"]),
  action_ref: z.string().trim().min(1).max(128).optional(),
  short_answer: z.string().trim().max(CHALLENGE_LIMITS.answerMaxChars).optional(),
  proof_strength: z.enum(["server_receipt", "manual_screenshot"]).optional(),
});

export async function POST(request: NextRequest) {
  try {
    assertValidOrigin(request);
    const owner = getOrCreateChallengeOwner(request);
    const raw = await parseJsonBody(request);
    const parsed = completionSchema.safeParse(raw);
    if (!parsed.success) {
      throw zodToApiError(parsed.error, 422);
    }

    const { mission, action_ref, short_answer, proof_strength } = parsed.data;

    if (mission === "M03" && !getCampaignEnv().challenge.m03_available) {
      throw new ServerApiError({
        status: 403,
        code: "FORBIDDEN",
        field: "mission",
        message: "Nhiệm vụ trang trí cây thông (M03) hiện đang tạm đóng.",
      });
    }

    if (mission === "M02" || mission === "M04") {
      if (!short_answer || !isValidShortAnswer(short_answer)) {
        throw new ServerApiError({
          status: 422,
          code: "VALIDATION_ERROR",
          field: "short_answer",
          message: `Câu trả lời cần từ ${CHALLENGE_LIMITS.answerMinChars} đến ${CHALLENGE_LIMITS.answerMaxChars} ký tự.`,
        });
      }
    }

    const store = getChallengeStore();
    const resolvedRef =
      action_ref ??
      `${mission}-${Date.now().toString(36).toUpperCase()}`;

    const result = await store.upsertCompletion({
      ownerTokenHash: owner.ownerTokenHash,
      mission,
      actionRef: resolvedRef,
      proofStrength:
        proof_strength ??
        (mission === "M03" ? "manual_screenshot" : "server_receipt"),
      shortAnswer: short_answer ? short_answer.trim() : null,
    });

    return attachChallengeOwnerCookie(
      jsonNoStore(result, { status: 200 }),
      owner,
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
