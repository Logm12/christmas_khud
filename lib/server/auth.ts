import "server-only";
import type { NextRequest, NextResponse } from "next/server";
import { getServerEnv } from "./env";
import { ServerApiError } from "./errors";
import { decryptJsonCookie, encryptJsonCookie } from "./hash";
import { getBackendStore, type AdminAllowlistRecord } from "./store";

export const ADMIN_COOKIE_NAME = "wl_admin_session";
const ADMIN_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 8; // 8 hours

export interface AdminSessionCookiePayload {
  accessToken: string;
  refreshToken?: string | null;
}

export interface AuthenticatedAdmin {
  authUserId: string;
  accessToken: string;
  allowlist: AdminAllowlistRecord;
  refreshedSession?: AdminSessionCookiePayload;
}

export function encodeAdminSessionCookie(
  payload: AdminSessionCookiePayload,
): string {
  const { adminSessionSecret } = getServerEnv();
  return encryptJsonCookie(adminSessionSecret, {
    accessToken: payload.accessToken,
    refreshToken: payload.refreshToken ?? null,
  });
}

export function readAdminSessionCookie(
  request: NextRequest,
): AdminSessionCookiePayload | null {
  const { adminSessionSecret } = getServerEnv();
  const raw = request.cookies.get(ADMIN_COOKIE_NAME)?.value?.trim();
  if (!raw) return null;

  const decoded = decryptJsonCookie<Partial<AdminSessionCookiePayload>>(
    adminSessionSecret,
    raw,
  );
  if (
    !decoded ||
    typeof decoded.accessToken !== "string" ||
    decoded.accessToken.trim().length === 0
  ) {
    return null;
  }

  return {
    accessToken: decoded.accessToken.trim(),
    refreshToken:
      typeof decoded.refreshToken === "string" &&
      decoded.refreshToken.trim().length > 0
        ? decoded.refreshToken.trim()
        : null,
  };
}

export function attachAdminSessionCookie<T>(
  response: NextResponse<T>,
  session: AdminSessionCookiePayload,
): NextResponse<T> {
  const { isProduction } = getServerEnv();
  response.cookies.set(ADMIN_COOKIE_NAME, encodeAdminSessionCookie(session), {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_COOKIE_MAX_AGE_SECONDS,
  });
  return response;
}

export function applyRefreshedAdminCookie<T>(
  response: NextResponse<T>,
  admin: AuthenticatedAdmin,
): NextResponse<T> {
  if (!admin.refreshedSession) {
    return response;
  }
  return attachAdminSessionCookie(response, admin.refreshedSession);
}

export function clearAdminSessionCookie<T>(
  response: NextResponse<T>,
): NextResponse<T> {
  const { isProduction } = getServerEnv();
  response.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

/**
 * Server-side admin guard used by EVERY `/api/admin/*` route (except login/logout).
 *
 * - Missing/invalid/tampered cookie -> 401 UNAUTHENTICATED
 * - Expired access token with valid refresh token -> silently refreshes session
 * - Valid Supabase user NOT in active admin allowlist -> 403 FORBIDDEN
 */
export async function requireAdmin(
  request: NextRequest,
): Promise<AuthenticatedAdmin> {
  const session = readAdminSessionCookie(request);
  if (!session) {
    throw new ServerApiError({
      status: 401,
      code: "UNAUTHENTICATED",
      message: "Bạn cần đăng nhập quản trị để thực hiện thao tác này.",
    });
  }

  const store = getBackendStore();
  let verification = await store.verifyAdminAccessToken(session.accessToken);
  let activeAccessToken = session.accessToken;
  let refreshedSession: AdminSessionCookiePayload | undefined;

  if (!verification.valid && session.refreshToken) {
    const refreshed = await store.refreshAdminSession(session.refreshToken);
    if (refreshed.ok && refreshed.accessToken && refreshed.authUserId) {
      activeAccessToken = refreshed.accessToken;
      verification = {
        valid: true,
        authUserId: refreshed.authUserId,
        email: refreshed.email,
      };
      refreshedSession = {
        accessToken: refreshed.accessToken,
        refreshToken: refreshed.refreshToken ?? session.refreshToken,
      };
    }
  }

  if (!verification.valid || !verification.authUserId) {
    throw new ServerApiError({
      status: 401,
      code: "UNAUTHENTICATED",
      message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.",
    });
  }

  const allowlist = await store.findAdminByAuthUser({
    authUserId: verification.authUserId,
    email: verification.email,
  });

  if (!allowlist || !allowlist.is_active || allowlist.role !== "admin") {
    throw new ServerApiError({
      status: 403,
      code: "FORBIDDEN",
      message: "Tài khoản không có quyền quản trị.",
    });
  }

  return {
    authUserId: verification.authUserId,
    accessToken: activeAccessToken,
    allowlist,
    refreshedSession,
  };
}
