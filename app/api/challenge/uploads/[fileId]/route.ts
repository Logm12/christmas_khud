import type { NextRequest } from "next/server";
import { readChallengeOwnerHash } from "@/lib/server/challenge-session";
import {
  cleanupReplacedEvidenceObject,
  getChallengeStore,
} from "@/lib/server/challenge-store";
import { assertValidOrigin } from "@/lib/server/csrf";
import {
  handleRouteError,
  jsonNoStore,
  ServerApiError,
} from "@/lib/server/errors";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ fileId: string }> },
) {
  try {
    assertValidOrigin(request);
    const ownerHash = readChallengeOwnerHash(request);
    if (!ownerHash) {
      throw new ServerApiError({
        status: 401,
        code: "UNAUTHENTICATED",
        message: "Không tìm thấy phiên làm bài hợp lệ.",
      });
    }

    const { fileId } = await context.params;
    const store = getChallengeStore();
    const result = await store.deleteDraftEvidenceFile(ownerHash, fileId);
    if (!result.deleted) {
      throw new ServerApiError({
        status: 404,
        code: "NOT_FOUND",
        message: "Không tìm thấy ảnh minh chứng hoặc hồ sơ đã khóa.",
      });
    }

    await cleanupReplacedEvidenceObject(result.objectKey);
    return jsonNoStore({ deleted: true }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
