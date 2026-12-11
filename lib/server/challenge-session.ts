import "server-only";
import type { NextRequest, NextResponse } from "next/server";
import { getServerEnv } from "./env";
import {
  generateRandomTokenHex,
  hmacSha256Hex,
  signTokenWithHmac,
  verifySignedToken,
} from "./hash";

export const CHALLENGE_OWNER_COOKIE_NAME = "wl_challenge_owner";
const OWNER_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
const VALID_OWNER_TOKEN_REGEX = /^[a-f0-9]{64}$/;
const OWNER_SIG_SCOPE = "challenge-owner-sig";

export interface ChallengeOwnerContext {
  token: string;
  signedCookieValue: string;
  ownerTokenHash: string;
  isNewCookie: boolean;
}

export function hashChallengeOwnerToken(token: string): string {
  const { cookieSecret } = getServerEnv();
  return hmacSha256Hex(cookieSecret, `challenge-owner:${token}`);
}

export function getOrCreateChallengeOwner(
  request: NextRequest,
): ChallengeOwnerContext {
  const { cookieSecret } = getServerEnv();
  const existing = request.cookies.get(CHALLENGE_OWNER_COOKIE_NAME)?.value;
  const verified = verifySignedToken(
    cookieSecret,
    OWNER_SIG_SCOPE,
    existing,
    VALID_OWNER_TOKEN_REGEX,
  );

  if (verified) {
    return {
      token: verified,
      signedCookieValue: existing!,
      ownerTokenHash: hashChallengeOwnerToken(verified),
      isNewCookie: false,
    };
  }

  const freshToken = generateRandomTokenHex(32);
  return {
    token: freshToken,
    signedCookieValue: signTokenWithHmac(
      cookieSecret,
      OWNER_SIG_SCOPE,
      freshToken,
    ),
    ownerTokenHash: hashChallengeOwnerToken(freshToken),
    isNewCookie: true,
  };
}

export function readChallengeOwnerHash(request: NextRequest): string | null {
  const { cookieSecret } = getServerEnv();
  const existing = request.cookies.get(CHALLENGE_OWNER_COOKIE_NAME)?.value;
  const verified = verifySignedToken(
    cookieSecret,
    OWNER_SIG_SCOPE,
    existing,
    VALID_OWNER_TOKEN_REGEX,
  );
  if (!verified) return null;
  return hashChallengeOwnerToken(verified);
}

export function attachChallengeOwnerCookie<T>(
  response: NextResponse<T>,
  context: ChallengeOwnerContext,
): NextResponse<T> {
  if (!context.isNewCookie) return response;
  const { isProduction } = getServerEnv();
  response.cookies.set(
    CHALLENGE_OWNER_COOKIE_NAME,
    context.signedCookieValue,
    {
      httpOnly: true,
      secure: isProduction,
      sameSite: "lax",
      path: "/",
      maxAge: OWNER_COOKIE_MAX_AGE_SECONDS,
    },
  );
  return response;
}

export function clearChallengeOwnerCookie<T>(
  response: NextResponse<T>,
): NextResponse<T> {
  const { isProduction } = getServerEnv();
  response.cookies.set(CHALLENGE_OWNER_COOKIE_NAME, "", {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

export function createChallengeOwnerCookieFromHashToken(
  token: string,
): string {
  const { cookieSecret } = getServerEnv();
  return signTokenWithHmac(cookieSecret, OWNER_SIG_SCOPE, token);
}

export function generateRecoverySecret(): {
  plain: string;
  hash: string;
} {
  const { cookieSecret } = getServerEnv();
  const plain = `WLR-${generateRandomTokenHex(12).toUpperCase()}`;
  const hash = hmacSha256Hex(cookieSecret, `recovery:${plain}`);
  return { plain, hash };
}

export function hashRecoverySecret(plain: string): string {
  const { cookieSecret } = getServerEnv();
  return hmacSha256Hex(cookieSecret, `recovery:${plain.trim()}`);
}

export function generateReceiptCode(): string {
  const part1 = generateRandomTokenHex(2).toUpperCase();
  const part2 = generateRandomTokenHex(2).toUpperCase();
  return `WL26-${part1}-${part2}`;
}
