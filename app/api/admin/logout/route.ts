import type { NextRequest } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  clearAdminSessionCookie,
} from "@/lib/server/auth";
import { assertValidOrigin } from "@/lib/server/csrf";
import { handleRouteError, noContentNoStore } from "@/lib/server/errors";
import { getBackendStore } from "@/lib/server/store";

export async function POST(request: NextRequest) {
  try {
    assertValidOrigin(request);

    const accessToken = request.cookies.get(ADMIN_COOKIE_NAME)?.value?.trim();
    if (accessToken) {
      const store = getBackendStore();
      const verified = await store.verifyAdminAccessToken(accessToken);
      if (verified.valid && verified.authUserId) {
        await store.writeAuditLog({
          actorId: verified.authUserId,
          action: "admin.logout",
          targetType: "session",
        });
      }
      await store.signOutAdminToken(accessToken);
    }

    const response = noContentNoStore();
    return clearAdminSessionCookie(response);
  } catch (error) {
    return handleRouteError(error);
  }
}
