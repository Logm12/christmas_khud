import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  attachChallengeOwnerCookie,
  clearChallengeOwnerCookie,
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

const patchDraftSchema = z.object({
  selected_elective: z.enum(["M03", "M04"]),
});

export async function GET(request: NextRequest) {
  try {
    void request.headers.get("accept");
    const owner = getOrCreateChallengeOwner(request);
    const store = getChallengeStore();
    const draft = await store.getOrCreateDraft(owner.ownerTokenHash);
    return attachChallengeOwnerCookie(jsonNoStore(draft, { status: 200 }), owner);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    assertValidOrigin(request);
    const owner = getOrCreateChallengeOwner(request);
    const raw = await parseJsonBody(request);
    const parsed = patchDraftSchema.safeParse(raw);
    if (!parsed.success) {
      throw zodToApiError(parsed.error, 422);
    }
    if (
      parsed.data.selected_elective === "M03" &&
      !getCampaignEnv().challenge.m03_available
    ) {
      throw new ServerApiError({
        status: 403,
        code: "FORBIDDEN",
        field: "selected_elective",
        message: "Nhiệm vụ trang trí cây thông (M03) hiện đang tạm đóng.",
      });
    }
    const store = getChallengeStore();
    const draft = await store.updateSelectedElective(
      owner.ownerTokenHash,
      parsed.data.selected_elective,
    );
    return attachChallengeOwnerCookie(jsonNoStore(draft, { status: 200 }), owner);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    assertValidOrigin(request);
    const res = jsonNoStore({ cleared: true }, { status: 200 });
    return clearChallengeOwnerCookie(res);
  } catch (error) {
    return handleRouteError(error);
  }
}
