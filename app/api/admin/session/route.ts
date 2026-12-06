import type { NextRequest } from "next/server";
import type { AdminSessionResponse } from "@/shared/contracts";
import { requireAdmin } from "@/lib/server/auth";
import { handleRouteError, jsonNoStore } from "@/lib/server/errors";

export async function GET(request: NextRequest) {
  try {
    const admin = await requireAdmin(request);

    const payload: AdminSessionResponse = {
      authenticated: true,
      username: admin.allowlist.username,
    };

    return jsonNoStore(payload, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
