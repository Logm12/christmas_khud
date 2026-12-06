import type { NextRequest } from "next/server";
import type { AdminSessionResponse } from "@/shared/contracts";
import {
  applyRefreshedAdminCookie,
  clearAdminSessionCookie,
  requireAdmin,
} from "@/lib/server/auth";
import {
  handleRouteError,
  jsonNoStore,
  ServerApiError,
} from "@/lib/server/errors";

export async function GET(request: NextRequest) {
  try {
    const admin = await requireAdmin(request);

    const payload: AdminSessionResponse = {
      authenticated: true,
      username: admin.allowlist.username,
    };

    const response = jsonNoStore(payload, { status: 200 });
    return applyRefreshedAdminCookie(response, admin);
  } catch (error) {
    const response = handleRouteError(error);
    if (error instanceof ServerApiError && error.status === 401) {
      return clearAdminSessionCookie(response);
    }
    return response;
  }
}
