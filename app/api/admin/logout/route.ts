import type { NextRequest } from "next/server";
import {
  clearAdminSessionCookie,
  readAdminSessionCookie,
} from "@/lib/server/auth";
import { assertValidOrigin } from "@/lib/server/csrf";
import { handleRouteError, noContentNoStore } from "@/lib/server/errors";
import { getBackendStore } from "@/lib/server/store";

export async function POST(request: NextRequest) {
  try {
    assertValidOrigin(request);

    const session = readAdminSessionCookie(request);
    if (session?.accessToken) {
      const store = getBackendStore();
      const verified = await store.verifyAdminAccessToken(session.accessToken);
      if (verified.valid && verified.authUserId) {
        await store.writeAuditLog({
          actorId: verified.authUserId,
          action: "admin.logout",
          targetType: "session",
        });
      }
      await store.signOutAdminToken(session.accessToken, session.refreshToken);
    }

    const response = noContentNoStore();
    return clearAdminSessionCookie(response);
  } catch (error) {
    return handleRouteError(error);
  }
}
