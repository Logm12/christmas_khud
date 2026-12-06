import "server-only";
import type { NextRequest, NextResponse } from "next/server";
import { getServerEnv } from "./env";
import {
  generateRandomTokenHex,
  hmacSha256Hex,
  signTokenWithHmac,
  verifySignedToken,
} from "./hash";

export const VISITOR_COOKIE_NAME = "wl_vid";
const VISITOR_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days
const VALID_VISITOR_TOKEN_REGEX = /^[a-f0-9]{64}$/;
const VISITOR_SIG_SCOPE = "visitor-sig";

export interface VisitorContext {
  token: string;
  signedCookieValue: string;
  visitorHash: string;
  isNewCookie: boolean;
}

export function createSignedVisitorCookieValue(token: string): string {
  const { cookieSecret } = getServerEnv();
  return signTokenWithHmac(cookieSecret, VISITOR_SIG_SCOPE, token);
}

export function getOrCreateVisitorContext(
  request: NextRequest,
): VisitorContext {
  const { cookieSecret } = getServerEnv();
  const existingCookie = request.cookies.get(VISITOR_COOKIE_NAME)?.value;
  const verifiedToken = verifySignedToken(
    cookieSecret,
    VISITOR_SIG_SCOPE,
    existingCookie,
    VALID_VISITOR_TOKEN_REGEX,
  );

  if (verifiedToken) {
    return {
      token: verifiedToken,
      signedCookieValue: existingCookie!,
      visitorHash: hmacSha256Hex(cookieSecret, `visitor:${verifiedToken}`),
      isNewCookie: false,
    };
  }

  const freshToken = generateRandomTokenHex(32);
  return {
    token: freshToken,
    signedCookieValue: signTokenWithHmac(
      cookieSecret,
      VISITOR_SIG_SCOPE,
      freshToken,
    ),
    visitorHash: hmacSha256Hex(cookieSecret, `visitor:${freshToken}`),
    isNewCookie: true,
  };
}

export function readVisitorHash(request: NextRequest): string | null {
  const { cookieSecret } = getServerEnv();
  const existingCookie = request.cookies.get(VISITOR_COOKIE_NAME)?.value;
  const verifiedToken = verifySignedToken(
    cookieSecret,
    VISITOR_SIG_SCOPE,
    existingCookie,
    VALID_VISITOR_TOKEN_REGEX,
  );
  if (!verifiedToken) {
    return null;
  }
  return hmacSha256Hex(cookieSecret, `visitor:${verifiedToken}`);
}

export function attachVisitorCookie<T>(
  response: NextResponse<T>,
  context: VisitorContext,
): NextResponse<T> {
  if (!context.isNewCookie) {
    return response;
  }

  const { isProduction } = getServerEnv();
  response.cookies.set(VISITOR_COOKIE_NAME, context.signedCookieValue, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: VISITOR_COOKIE_MAX_AGE_SECONDS,
  });
  return response;
}

function firstHeaderIp(value: string | null): string | null {
  if (!value) return null;
  const first = value
    .split(",")
    .map((part) => part.trim())
    .find(Boolean);
  return first || null;
}

function lastHeaderIp(value: string | null): string | null {
  if (!value) return null;
  const parts = value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1]! : null;
}

/**
 * Extracts client IP preferring edge/platform-set headers (`x-vercel-forwarded-for`,
 * `cf-connecting-ip`, `x-real-ip`) over client-prependable `x-forwarded-for` first elements.
 */
export function extractClientIp(request: Request): string {
  const vercelIp = firstHeaderIp(
    request.headers.get("x-vercel-forwarded-for"),
  );
  if (vercelIp) return vercelIp;

  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const peerForwardedIp = lastHeaderIp(request.headers.get("x-forwarded-for"));
  if (peerForwardedIp) return peerForwardedIp;

  return "unknown-ip";
}

/**
 * Short-term daily-salted HMAC hash of client IP for anti-abuse rate limiting.
 * Raw IPs are NEVER persisted to the database or logs.
 */
export function getHashedClientIp(request: Request): string {
  const { cookieSecret } = getServerEnv();
  const rawIp = extractClientIp(request);
  const daySalt = new Date().toISOString().slice(0, 10);
  return hmacSha256Hex(cookieSecret, `ip:${daySalt}:${rawIp}`);
}
