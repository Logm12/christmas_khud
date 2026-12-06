import type { NextRequest } from "next/server";
import type { AdminSessionResponse } from "@/shared/contracts";
import { attachAdminSessionCookie } from "@/lib/server/auth";
import { assertValidOrigin } from "@/lib/server/csrf";
import { getServerEnv } from "@/lib/server/env";
import {
  handleRouteError,
  jsonNoStore,
  parseJsonBody,
  ServerApiError,
  zodToApiError,
} from "@/lib/server/errors";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { getBackendStore } from "@/lib/server/store";
import { adminLoginBodySchema } from "@/lib/server/validation";
import { getHashedClientIp } from "@/lib/server/visitor";

const INVALID_CREDENTIALS_ERROR = () =>
  new ServerApiError({
    status: 401,
    code: "UNAUTHENTICATED",
    message: "Tên đăng nhập hoặc mật khẩu không đúng.",
  });

export async function POST(request: NextRequest) {
  try {
    assertValidOrigin(request);

    const env = getServerEnv();
    const ipHash = getHashedClientIp(request);

    await enforceRateLimit({
      scope: "admin_login_ip",
      subjectKey: ipHash,
      maxRequests: env.rateLimits.loginMax,
      windowSeconds: env.rateLimits.loginWindowSec,
    });

    const rawBody = await parseJsonBody(request);
    const parsedBody = adminLoginBodySchema.safeParse(rawBody);
    if (!parsedBody.success) {
      throw zodToApiError(parsedBody.error, 422);
    }

    const { username, password } = parsedBody.data;
    const normalizedIdentifier = username.toLowerCase();

    await enforceRateLimit({
      scope: "admin_login_identifier",
      subjectKey: normalizedIdentifier,
      maxRequests: env.rateLimits.loginMax,
      windowSeconds: env.rateLimits.loginWindowSec,
    });

    const store = getBackendStore();

    // Supports both short username and email via admin_allowlist
    const allowlistRecord = await store.findAdminByIdentifier(
      normalizedIdentifier,
    );
    if (
      !allowlistRecord ||
      !allowlistRecord.is_active ||
      allowlistRecord.role !== "admin"
    ) {
      throw INVALID_CREDENTIALS_ERROR();
    }

    const signIn = await store.signInAdminWithPassword(
      allowlistRecord.email,
      password,
    );

    if (!signIn.ok || !signIn.accessToken || !signIn.authUserId) {
      throw INVALID_CREDENTIALS_ERROR();
    }

    if (
      allowlistRecord.auth_user_id &&
      allowlistRecord.auth_user_id !== signIn.authUserId
    ) {
      throw new ServerApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "Tài khoản quản trị chưa được liên kết hợp lệ.",
      });
    }

    await store.writeAuditLog({
      actorId: signIn.authUserId,
      action: "admin.login",
      targetType: "session",
      metadata: { username: allowlistRecord.username },
    });

    const payload: AdminSessionResponse = {
      authenticated: true,
      username: allowlistRecord.username,
    };

    const response = jsonNoStore(payload, { status: 200 });
    return attachAdminSessionCookie(response, {
      accessToken: signIn.accessToken,
      refreshToken: signIn.refreshToken ?? null,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
