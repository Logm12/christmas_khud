import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  CHALLENGE_LIMITS,
  isValidMssvFormat,
  isValidShortAnswer,
} from "@/shared/contracts";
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
import { hashCanonicalPayload } from "@/lib/server/hash";
import { idempotencyKeyHeaderSchema } from "@/lib/server/validation";

const submitSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(CHALLENGE_LIMITS.fullNameMinChars)
    .max(CHALLENGE_LIMITS.fullNameMaxChars),
  mssv: z
    .string()
    .trim()
    .refine(isValidMssvFormat, "Mã sinh viên không hợp lệ (4-24 ký tự chữ/số)."),
  class_name: z
    .string()
    .trim()
    .min(CHALLENGE_LIMITS.classNameMinChars)
    .max(CHALLENGE_LIMITS.classNameMaxChars),
  consent_accepted: z.literal(true),
  selected_elective: z.enum(["M03", "M04"]),
  m02_answer: z
    .string()
    .trim()
    .refine(
      isValidShortAnswer,
      `Câu trả lời M02 cần từ ${CHALLENGE_LIMITS.answerMinChars} đến ${CHALLENGE_LIMITS.answerMaxChars} ký tự.`,
    ),
  m04_reason: z.string().trim().optional(),
});

export async function POST(request: NextRequest) {
  try {
    assertValidOrigin(request);

    const env = getCampaignEnv();
    if (!env.challenge.enabled) {
      throw new ServerApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "Cổng nộp minh chứng thử thách hiện đang đóng.",
      });
    }
    if (
      env.challenge.close_at &&
      Date.now() > Date.parse(env.challenge.close_at)
    ) {
      throw new ServerApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "Đã quá thời hạn nộp minh chứng thử thách.",
      });
    }

    const rawIdem = request.headers.get("idempotency-key");
    const parsedKey = idempotencyKeyHeaderSchema.safeParse(rawIdem);
    if (!parsedKey.success) {
      throw new ServerApiError({
        status: 400,
        code: "VALIDATION_ERROR",
        field: "idempotency-key",
        message: "Thiếu hoặc sai định dạng header Idempotency-Key.",
      });
    }

    const owner = getOrCreateChallengeOwner(request);
    const rawBody = await parseJsonBody(request);
    const parsed = submitSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw zodToApiError(parsed.error, 422);
    }

    if (
      parsed.data.selected_elective === "M03" &&
      !env.challenge.m03_available
    ) {
      throw new ServerApiError({
        status: 403,
        code: "FORBIDDEN",
        field: "selected_elective",
        message: "Nhiệm vụ trang trí cây thông (M03) hiện đang tạm đóng.",
      });
    }

    if (
      parsed.data.selected_elective === "M04" &&
      (!parsed.data.m04_reason || !isValidShortAnswer(parsed.data.m04_reason))
    ) {
      throw new ServerApiError({
        status: 422,
        code: "VALIDATION_ERROR",
        field: "m04_reason",
        message: `Lý do chọn lời chúc M04 cần từ ${CHALLENGE_LIMITS.answerMinChars} đến ${CHALLENGE_LIMITS.answerMaxChars} ký tự.`,
      });
    }

    const requestHash = hashCanonicalPayload(parsed.data);
    const store = getChallengeStore();
    const result = await store.submitOrResubmit({
      ownerTokenHash: owner.ownerTokenHash,
      idempotencyKey: parsedKey.data,
      requestHash,
      input: parsed.data,
    });

    if (result.outcome === "conflict") {
      throw new ServerApiError({
        status: 409,
        code: "CONFLICT",
        message: result.message,
      });
    }
    if (result.outcome === "incomplete") {
      throw new ServerApiError({
        status: 422,
        code: "VALIDATION_ERROR",
        message: result.message,
      });
    }

    const status = result.outcome === "created" ? 201 : 200;
    return attachChallengeOwnerCookie(
      jsonNoStore(result.data, { status }),
      owner,
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
