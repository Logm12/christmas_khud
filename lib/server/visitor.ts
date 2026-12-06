import "server-only";
import type { NextRequest, NextResponse } from "next/server";
import { getServerEnv } from "./env";
import { generateRandomTokenHex, hmacSha256Hex } from "./hash";

export const VISITOR_COOKIE_NAME = "wl_vid";
const VISITOR_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days
const VALID_VISITOR_TOKEN_REGEX = /^[a-f0-9]{64}$/;

export interface VisitorContext {
  token: string;
  visitorHash: string;
  isNewCookie: boolean;
}

export function getOrCreateVisitorContext(
  request: NextRequest,
): VisitorContext {
  const { cookieSecret } = getServerEnv();
  const existing = request.cookies.get(VISITOR_COOKIE_NAME)?.value;

  if (existing && VALID_VISITOR_TOKEN_REGEX.test(existing)) {
    return {
      token: existing,
      visitorHash: hmacSha256Hex(cookieSecret, `visitor:${existing}`),
      isNewCookie: false,
    };
  }

  const freshToken = generateRandomTokenHex(32);
  return {
    token: freshToken,
    visitorHash: hmacSha256Hex(cookieSecret, `visitor:${freshToken}`),
    isNewCookie: true,
  };
}

export function readVisitorHash(request: NextRequest): string | null {
  const { cookieSecret } = getServerEnv();
  const existing = request.cookies.get(VISITOR_COOKIE_NAME)?.value;
  if (!existing || !VALID_VISITOR_TOKEN_REGEX.test(existing)) {
    return null;
  }
  return hmacSha256Hex(cookieSecret, `visitor:${existing}`);
}

export function attachVisitorCookie<T>(
  response: NextResponse<T>,
  context: VisitorContext,
): NextResponse<T> {
  if (!context.isNewCookie) {
    return response;
  }

  const { isProduction } = getServerEnv();
  response.cookies.set(VISITOR_COOKIE_NAME, context.token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: VISITOR_COOKIE_MAX_AGE_SECONDS,
  });
  return response;
}

/**
 * Short-term daily-salted HMAC hash of client IP for anti-abuse rate limiting.
 * Raw IPs are NEVER persisted to the database or logs.
 */
export function getHashedClientIp(request: Request): string {
  const { cookieSecret } = getServerEnv();
  const forwarded = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const rawIp =
    forwarded?.split(",")[0]?.trim() || realIp?.trim() || "unknown-ip";

  const daySalt = new Date().toISOString().slice(0, 10);
  return hmacSha256Hex(cookieSecret, `ip:${daySalt}:${rawIp}`);
}
