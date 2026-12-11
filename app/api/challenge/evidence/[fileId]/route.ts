import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/server/auth";
import { readChallengeOwnerHash } from "@/lib/server/challenge-session";
import { getChallengeStore } from "@/lib/server/challenge-store";
import { handleRouteError, ServerApiError } from "@/lib/server/errors";
import { readPrivateEvidenceObject } from "@/lib/server/evidence-storage";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ fileId: string }> },
) {
  try {
    void request.headers.get("accept");
    const { fileId } = await context.params;
    const store = getChallengeStore();
    const record = await store.getEvidenceFileById(fileId);

    if (!record) {
      throw new ServerApiError({
        status: 404,
        code: "NOT_FOUND",
        message: "Không tìm thấy tệp minh chứng.",
      });
    }

    const ownerHash = readChallengeOwnerHash(request);
    let authorized = Boolean(ownerHash && ownerHash === record.ownerTokenHash);

    if (!authorized) {
      try {
        await requireAdmin(request);
        authorized = true;
      } catch {
        authorized = false;
      }
    }

    if (!authorized) {
      throw new ServerApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "Bạn không có quyền truy cập tệp minh chứng này.",
      });
    }

    const buffer = await readPrivateEvidenceObject(record.file.object_key);
    if (!buffer) {
      throw new ServerApiError({
        status: 404,
        code: "NOT_FOUND",
        message: "Tệp minh chứng không còn tồn tại trong kho lưu trữ.",
      });
    }

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": record.file.mime_type,
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
