import "server-only";
import type { NextRequest, NextResponse } from "next/server";
import { getServerEnv } from "./env";
import { ServerApiError } from "./errors";
import { getBackendStore, type AdminAllowlistRecord } from "./store";

export const ADMIN_COOKIE_NAME = "wl_admin_session";
const ADMIN_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 8; // 8 hours

export interface AuthenticatedAdmin {
  authUserId: string;
  accessToken: string;
  allowlist: AdminAllowlistRecord;
}

export function attachAdminSessionCookie<T>(
  response: NextResponse<T>,
  accessToken: string,
): NextResponse<T> {
  const { isProduction } = getServerEnv();
  response.cookies.set(ADMIN_COOKIE_NAME, accessToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_COOKIE_MAX_AGE_SECONDS,
  });
  return response;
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
 * - Missing/invalid/expired token -> 401 UNAUTHENTICATED
 * - Valid Supabase user NOT in active admin allowlist -> 403 FORBIDDEN
 */
export async function requireAdmin(
  request: NextRequest,
): Promise<AuthenticatedAdmin> {
  const accessToken = request.cookies.get(ADMIN_COOKIE_NAME)?.value?.trim();
  if (!accessToken) {
    throw new ServerApiError({
      status: 401,
      code: "UNAUTHENTICATED",
      message: "Bạn cần đăng nhập quản trị để thực hiện thao tác này.",
    });
  }

  const store = getBackendStore();
  const verification = await store.verifyAdminAccessToken(accessToken);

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
    accessToken,
    allowlist,
  };
}
