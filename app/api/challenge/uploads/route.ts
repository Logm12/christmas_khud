import type { NextRequest } from "next/server";
import { CHALLENGE_LIMITS, isMissionId } from "@/shared/contracts";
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
  ServerApiError,
} from "@/lib/server/errors";
import {
  deletePrivateEvidenceObject,
  generateRandomEvidenceObjectKey,
  storePrivateEvidenceObject,
} from "@/lib/server/evidence-storage";
import {
  ImageVerificationError,
  verifyEvidenceImageBuffer,
} from "@/lib/server/image-verify";

export async function POST(request: NextRequest) {
  try {
    assertValidOrigin(request);
    const owner = getOrCreateChallengeOwner(request);

    const formData = await request.formData();
    const rawMission = formData.get("mission");
    const rawFile = formData.get("file");

    if (!isMissionId(rawMission)) {
      throw new ServerApiError({
        status: 422,
        code: "VALIDATION_ERROR",
        field: "mission",
        message: "Mã nhiệm vụ không hợp lệ.",
      });
    }

    if (rawMission === "M03" && !getCampaignEnv().challenge.m03_available) {
      throw new ServerApiError({
        status: 403,
        code: "FORBIDDEN",
        field: "mission",
        message: "Nhiệm vụ trang trí cây thông (M03) hiện đang tạm đóng.",
      });
    }

    if (!(rawFile instanceof File)) {
      throw new ServerApiError({
        status: 422,
        code: "VALIDATION_ERROR",
        field: "file",
        message: "Vui lòng chọn một tệp ảnh minh chứng.",
      });
    }

    if (rawFile.size > CHALLENGE_LIMITS.maxInputFileBytes) {
      throw new ServerApiError({
        status: 413,
        code: "VALIDATION_ERROR",
        field: "file",
        message: "Ảnh gốc vượt quá giới hạn 10 MiB.",
      });
    }

    const buffer = Buffer.from(await rawFile.arrayBuffer());
    let verified;
    try {
      verified = verifyEvidenceImageBuffer(buffer);
    } catch (err) {
      if (err instanceof ImageVerificationError) {
        throw new ServerApiError({
          status: 422,
          code: "VALIDATION_ERROR",
          field: "file",
          message: err.message,
        });
      }
      throw err;
    }

    const objectKey = generateRandomEvidenceObjectKey(verified.extension);
    await storePrivateEvidenceObject({
      objectKey,
      buffer,
      mimeType: verified.mimeType,
    });

    const store = getChallengeStore();
    let summary;
    try {
      summary = await store.recordEvidenceFile({
        ownerTokenHash: owner.ownerTokenHash,
        mission: rawMission,
        objectKey,
        mimeType: verified.mimeType,
        byteSize: verified.byteSize,
        width: verified.width,
        height: verified.height,
        sha256: verified.sha256,
      });
    } catch (recordErr) {
      // Only remove storage object when confirmed unreferenced; preserve on ambiguous check
      let referenced = true;
      try {
        referenced = await store.isEvidenceObjectReferenced(objectKey);
      } catch {
        referenced = true;
      }
      if (!referenced) {
        await deletePrivateEvidenceObject(objectKey).catch(() => undefined);
      }
      throw recordErr;
    }

    return attachChallengeOwnerCookie(
      jsonNoStore({ file: summary }, { status: 201 }),
      owner,
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
