import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as adminLoginPOST } from "@/app/api/admin/login/route";
import { GET as adminSessionGET } from "@/app/api/admin/session/route";
import { PATCH as adminWishModeratePATCH } from "@/app/api/admin/wishes/[id]/route";
import { POST as adminResendConsentPOST } from "@/app/api/admin/wishes/[id]/resend-consent/route";
import { GET as adminWishesGET, PATCH as adminWishesBulkPATCH } from "@/app/api/admin/wishes/route";
import { GET as consentGET, POST as consentPOST } from "@/app/api/consent/route";
import { GET as wishesGET, POST as wishesPOST } from "@/app/api/wishes/route";
import {
  ADMIN_COOKIE_NAME,
  encodeAdminSessionCookie,
} from "@/lib/server/auth";
import { setClockForTesting } from "@/lib/server/clock";
import {
  buildRecipientConsentEmailContent,
  setEmailSenderForTesting,
  type RecipientConsentEmailPayload,
} from "@/lib/server/email";
import { setBackendStoreForTesting } from "@/lib/server/store";
import { VISITOR_COOKIE_NAME } from "@/lib/server/visitor";
import {
  parseAdminResendConsentResponse,
  parseCreateWishResponse,
  parseRecipientConsentLookupResponse,
  parseRecipientConsentSubmitResponse,
  parseWishListResponse,
} from "@/shared/contracts";
import { InMemoryBackendStore } from "../helpers/in-memory-store";

const BASE_URL = "http://localhost:3000";

function makeRequest(
  path: string,
  options?: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
    cookies?: Record<string, string>;
    ip?: string;
  },
): NextRequest {
  const method = options?.method ?? "GET";
  const headers = new Headers(options?.headers ?? {});
  if (method !== "GET" && method !== "HEAD" && !headers.has("origin")) {
    headers.set("origin", BASE_URL);
  }
  if (options?.body !== undefined && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  if (options?.ip) {
    headers.set("x-real-ip", options.ip);
  }
  if (options?.cookies && Object.keys(options.cookies).length > 0) {
    const cookieHeader = Object.entries(options.cookies)
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
    headers.set("cookie", cookieHeader);
  }

  return new NextRequest(`${BASE_URL}${path}`, {
    method,
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

function extractTokenFromUrl(consentUrl: string): string {
  const parsed = new URL(consentUrl);
  return parsed.searchParams.get("token") ?? "";
}

function extractSetCookieValue(res: Response, name: string): string | null {
  const header = res.headers.get("set-cookie");
  if (!header) return null;
  const match = header.match(new RegExp(`${name}=([^;]+)`));
  return match?.[1] ?? null;
}

describe("P0 Recipient Email Consent & P1 Security Hardening", () => {
  let store: InMemoryBackendStore;
  let adminCookie: string;
  let sentEmails: RecipientConsentEmailPayload[];

  beforeEach(() => {
    store = new InMemoryBackendStore();
    setBackendStoreForTesting(store);
    setClockForTesting(() => new Date("2026-12-06T12:00:00.000Z"));
    sentEmails = [];
    setEmailSenderForTesting({
      async sendRecipientConsentEmail(payload) {
        sentEmails.push(payload);
        return { sent: true };
      },
    });
    const seeded = store.seedAdmin({
      username: "mod_lead",
      email: "lead@vnuis.edu.vn",
      password: "StrongPassword!123",
    });
    adminCookie = encodeAdminSessionCookie({ accessToken: seeded.token });
  });

  afterEach(() => {
    setEmailSenderForTesting(null);
    setClockForTesting(null);
    setBackendStoreForTesting(null);
  });

  it("sends consent email on approval without leaking real names, records consent, and STILL blocks reveal before Christmas", async () => {
    // 1. Submit wish with recipient_email (before reveal, while pending -> NO email sent yet)
    const createRes = await wishesPOST(
      makeRequest("/api/wishes", {
        method: "POST",
        headers: { "idempotency-key": "consent-wish-0001" },
        ip: "10.20.0.1",
        body: {
          title: "Gửi bạn mùa đông",
          message: "Chúc cậu một Giáng sinh ấm áp nhé.",
          sender_nickname: "Nắng Sớm",
          sender_real_name: "Nguyễn Minh Khôi",
          recipient_nickname: "Mây Mùa Đông",
          recipient_real_name: "Trần Thảo Vy",
          recipient_email: "thaovy.consent@example.test",
          sender_consent_reveal: true,
        },
      }),
    );
    expect(createRes.status).toBe(201);
    const wishId = parseCreateWishResponse(await createRes.json()).id;
    expect(sentEmails).toHaveLength(0);

    // 2. Admin approves wish -> email dispatched automatically
    const approveRes = await adminWishModeratePATCH(
      makeRequest(`/api/admin/wishes/${wishId}`, {
        method: "PATCH",
        cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
        body: { action: "approve" },
      }),
      { params: Promise.resolve({ id: wishId }) },
    );
    expect(approveRes.status).toBe(200);
    expect(sentEmails).toHaveLength(1);

    const dispatched = sentEmails[0]!;
    expect(dispatched.to).toBe("thaovy.consent@example.test");
    const emailContent = buildRecipientConsentEmailContent(dispatched);
    expect(emailContent.text).not.toContain("Nguyễn Minh Khôi");
    expect(emailContent.text).not.toContain("Trần Thảo Vy");
    expect(emailContent.html).not.toContain("Nguyễn Minh Khôi");
    expect(emailContent.html).not.toContain("Trần Thảo Vy");
    expect(emailContent.text).toContain("24/12/2026");

    const token = extractTokenFromUrl(dispatched.consentUrl);
    expect(token).toMatch(/^[a-f0-9]{64}$/);

    // 3. GET /api/consent is read-only & leaks ZERO real names / emails
    const lookupRes = await consentGET(
      makeRequest(`/api/consent?token=${token}`, { ip: "10.20.0.2" }),
    );
    expect(lookupRes.status).toBe(200);
    const lookupRaw = await lookupRes.text();
    expect(lookupRaw).not.toContain("Nguyễn Minh Khôi");
    expect(lookupRaw).not.toContain("Trần Thảo Vy");
    expect(lookupRaw).not.toContain("thaovy.consent@example.test");
    const lookup = parseRecipientConsentLookupResponse(JSON.parse(lookupRaw));
    expect(lookup.status).toBe("pending");
    expect(lookup.revealed).toBe(false);
    expect(store.wishes.get(wishId)?.recipient_consent_status).toBe("pending");

    // 4. Admin can resend consent while pending (mints a second token; confirming invalidates both)
    const resendRes = await adminResendConsentPOST(
      makeRequest(`/api/admin/wishes/${wishId}/resend-consent`, {
        method: "POST",
        cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
        ip: "10.20.0.3",
      }),
      { params: Promise.resolve({ id: wishId }) },
    );
    expect(resendRes.status).toBe(200);
    expect(parseAdminResendConsentResponse(await resendRes.json())).toEqual({
      sent: true,
    });
    expect(sentEmails).toHaveLength(2);
    const latestToken = extractTokenFromUrl(sentEmails[1]!.consentUrl);

    // 5. Recipient confirms consent BEFORE Christmas
    const submitRes = await consentPOST(
      makeRequest("/api/consent", {
        method: "POST",
        ip: "10.20.0.4",
        body: { token: latestToken, decision: "verify" },
      }),
    );
    expect(submitRes.status).toBe(200);
    const submitted = parseRecipientConsentSubmitResponse(
      await submitRes.json(),
    );
    expect(submitted.status).toBe("verified");
    expect(submitted.revealed).toBe(false);
    expect(store.wishes.get(wishId)?.recipient_consent_status).toBe("verified");

    // Replaying first or second token fails with 409 CONFLICT
    const replayRes = await consentPOST(
      makeRequest("/api/consent", {
        method: "POST",
        ip: "10.20.0.5",
        body: { token, decision: "decline" },
      }),
    );
    expect(replayRes.status).toBe(409);

    // Admin resend after already verified -> 409 CONFLICT
    const resendAfterRes = await adminResendConsentPOST(
      makeRequest(`/api/admin/wishes/${wishId}/resend-consent`, {
        method: "POST",
        cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
        ip: "10.20.0.6",
      }),
      { params: Promise.resolve({ id: wishId }) },
    );
    expect(resendAfterRes.status).toBe(409);

    // 6. CRITICAL INVARIANT: 1 second BEFORE Christmas (2026-12-23T16:59:59Z),
    // real names STILL stay null even though recipient verified early!
    setClockForTesting(() => new Date("2026-12-23T16:59:59.000Z"));
    const wallBefore = parseWishListResponse(
      await (await wishesGET(makeRequest("/api/wishes"))).json(),
    );
    expect(wallBefore.items[0]!.revealed).toBe(false);
    expect(wallBefore.items[0]!.sender_real_name).toBeNull();
    expect(wallBefore.items[0]!.recipient_real_name).toBeNull();

    // 7. AT Christmas (2026-12-23T17:00:00Z): both real names reveal!
    setClockForTesting(() => new Date("2026-12-23T17:00:00.000Z"));
    const wallAfter = parseWishListResponse(
      await (await wishesGET(makeRequest("/api/wishes"))).json(),
    );
    expect(wallAfter.items[0]!.revealed).toBe(true);
    expect(wallAfter.items[0]!.sender_real_name).toBe("Nguyễn Minh Khôi");
    expect(wallAfter.items[0]!.recipient_real_name).toBe("Trần Thảo Vy");
  });

  it("handles decline, expired tokens (409), and invalid tokens (404)", async () => {
    const createRes = await wishesPOST(
      makeRequest("/api/wishes", {
        method: "POST",
        headers: { "idempotency-key": "consent-decline-0001" },
        ip: "10.21.0.1",
        body: {
          title: "Lời chúc thứ hai",
          message: "Mong cậu luôn bình an.",
          sender_nickname: "Đèn Lồng",
          sender_real_name: "Phạm Gia Huy",
          recipient_nickname: "Sao Đêm",
          recipient_real_name: "Lê Bảo Ngọc",
          recipient_email: "baongoc.decline@example.test",
          sender_consent_reveal: true,
        },
      }),
    );
    const wishId = parseCreateWishResponse(await createRes.json()).id;

    await adminWishModeratePATCH(
      makeRequest(`/api/admin/wishes/${wishId}`, {
        method: "PATCH",
        cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
        body: { action: "approve" },
      }),
      { params: Promise.resolve({ id: wishId }) },
    );

    const token = extractTokenFromUrl(sentEmails[0]!.consentUrl);

    // Invalid token -> 404
    expect(
      (await consentGET(makeRequest(`/api/consent?token=${"b".repeat(64)}`)))
        .status,
    ).toBe(404);

    // Decline keeps recipient_real_name hidden forever (even after Christmas)
    const declineRes = await consentPOST(
      makeRequest("/api/consent", {
        method: "POST",
        ip: "10.21.0.2",
        body: { token, decision: "decline" },
      }),
    );
    expect(declineRes.status).toBe(200);
    expect(store.wishes.get(wishId)?.recipient_consent_status).toBe("declined");

    setClockForTesting(() => new Date("2026-12-23T17:00:05.000Z"));
    const wallAfter = parseWishListResponse(
      await (await wishesGET(makeRequest("/api/wishes"))).json(),
    );
    expect(wallAfter.items[0]!.sender_real_name).toBe("Phạm Gia Huy");
    expect(wallAfter.items[0]!.recipient_real_name).toBeNull();

    // Expired token check
    const expiredWish = await wishesPOST(
      makeRequest("/api/wishes", {
        method: "POST",
        headers: { "idempotency-key": "consent-expired-0001" },
        ip: "10.21.0.3",
        body: {
          title: "Lời chúc hết hạn",
          message: "Chúc an lành.",
          sender_nickname: "Gió",
          sender_real_name: "Lê Văn A",
          recipient_nickname: "Mây",
          recipient_real_name: "Nguyễn Thị B",
          recipient_email: "expired.test@example.test",
          sender_consent_reveal: true,
        },
      }),
    );
    const expiredId = parseCreateWishResponse(await expiredWish.json()).id;
    await adminWishModeratePATCH(
      makeRequest(`/api/admin/wishes/${expiredId}`, {
        method: "PATCH",
        cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
        body: { action: "approve" },
      }),
      { params: Promise.resolve({ id: expiredId }) },
    );
    const expToken = extractTokenFromUrl(sentEmails[1]!.consentUrl);
    for (const row of store.consentTokens.values()) {
      if (row.wish_id === expiredId) {
        row.expires_at = "2020-01-01T00:00:00.000Z";
      }
    }

    const expGet = await consentGET(
      makeRequest(`/api/consent?token=${expToken}`, { ip: "10.21.0.4" }),
    );
    expect(expGet.status).toBe(200);
    expect(parseRecipientConsentLookupResponse(await expGet.json()).status).toBe(
      "expired",
    );

    const expPost = await consentPOST(
      makeRequest("/api/consent", {
        method: "POST",
        ip: "10.21.0.5",
        body: { token: expToken, decision: "verify" },
      }),
    );
    expect(expPost.status).toBe(409);
  });

  it("rejects tampered admin/visitor cookies and rotates expired accessToken using refreshToken", async () => {
    // Unsigned / tampered admin cookie -> 401 and clears cookie
    const invalidAdminRes = await adminSessionGET(
      makeRequest("/api/admin/session", {
        cookies: { [ADMIN_COOKIE_NAME]: "unsigned-raw-jwt" },
      }),
    );
    expect(invalidAdminRes.status).toBe(401);
    expect(invalidAdminRes.headers.get("set-cookie")).toContain(
      `${ADMIN_COOKIE_NAME}=`,
    );

    // Login issues encrypted session cookie containing access + refresh tokens
    const loginRes = await adminLoginPOST(
      makeRequest("/api/admin/login", {
        method: "POST",
        ip: "10.22.0.1",
        body: { username: "mod_lead", password: "StrongPassword!123" },
      }),
    );
    expect(loginRes.status).toBe(200);
    const cookieVal = extractSetCookieValue(loginRes, ADMIN_COOKIE_NAME)!;
    expect(cookieVal.startsWith("v1.")).toBe(true);

    // Simulate Supabase JWT access_token expiry while refresh_token remains valid
    store.activeTokens.clear();
    const refreshedRes = await adminWishesGET(
      makeRequest("/api/admin/wishes?status=pending", {
        cookies: { [ADMIN_COOKIE_NAME]: cookieVal },
      }),
    );
    expect(refreshedRes.status).toBe(200);
    const rotatedCookie = extractSetCookieValue(
      refreshedRes,
      ADMIN_COOKIE_NAME,
    );
    expect(rotatedCookie).toBeTruthy();
    expect(rotatedCookie).not.toBe(cookieVal);

    // Unsigned forged visitor cookie is ignored and replaced with a signed cookie
    const wishRes = await wishesPOST(
      makeRequest("/api/wishes", {
        method: "POST",
        headers: { "idempotency-key": "unsigned-vid-test-01" },
        ip: "10.22.0.2",
        cookies: { [VISITOR_COOKIE_NAME]: "f".repeat(64) },
        body: {
          title: "Kiểm tra cookie",
          message: "Chúc giáng sinh vui vẻ.",
          sender_nickname: "Bạn nhỏ",
          sender_real_name: "Trần Minh A",
          recipient_nickname: "Bạn lớn",
          recipient_real_name: "Lê Thị B",
          recipient_email: null,
          sender_consent_reveal: true,
        },
      }),
    );
    expect(wishRes.status).toBe(201);
    const mintedCookie = extractSetCookieValue(wishRes, VISITOR_COOKIE_NAME);
    expect(mintedCookie).toMatch(/^[a-f0-9]{64}\.[a-f0-9]{32}$/);
    expect(mintedCookie).not.toBe("f".repeat(64));
  });

  it("sends consent emails on bulk approve only for wishes with recipient_email and sends none on bulk reject", async () => {
    await wishesPOST(
      makeRequest("/api/wishes", {
        method: "POST",
        headers: { "idempotency-key": "bulk-consent-0001" },
        ip: "10.23.0.1",
        body: {
          title: "Wish with email",
          message: "Chúc cậu một mùa đông ấm áp.",
          sender_nickname: "Nắng Sớm",
          sender_real_name: "Nguyễn A",
          recipient_nickname: "Mây Chiều",
          recipient_real_name: "Trần B",
          recipient_email: "maychieu@example.test",
          sender_consent_reveal: true,
        },
      }),
    );
    await wishesPOST(
      makeRequest("/api/wishes", {
        method: "POST",
        headers: { "idempotency-key": "bulk-consent-0002" },
        ip: "10.23.0.2",
        body: {
          title: "Wish without email",
          message: "Chúc cậu thật nhiều niềm vui.",
          sender_nickname: "Gió Đêm",
          sender_real_name: "Phạm C",
          recipient_nickname: "Tuyết Rơi",
          recipient_real_name: "Lê D",
          recipient_email: null,
          sender_consent_reveal: true,
        },
      }),
    );

    expect(sentEmails).toHaveLength(0);

    const approveRes = await adminWishesBulkPATCH(
      makeRequest("/api/admin/wishes", {
        method: "PATCH",
        cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
        body: { action: "approve" },
      }),
    );
    expect(approveRes.status).toBe(200);
    expect(await approveRes.json()).toEqual({
      action: "approve",
      status: "approved",
      updated_count: 2,
    });
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0]?.to).toBe("maychieu@example.test");

    sentEmails = [];
    await wishesPOST(
      makeRequest("/api/wishes", {
        method: "POST",
        headers: { "idempotency-key": "bulk-consent-0003" },
        ip: "10.23.0.3",
        body: {
          title: "Wish to reject",
          message: "Chúc cậu thi tốt.",
          sender_nickname: "Đèn Vàng",
          sender_real_name: "Hoàng E",
          recipient_nickname: "Sao Bắc",
          recipient_real_name: "Đỗ F",
          recipient_email: "saobac@example.test",
          sender_consent_reveal: true,
        },
      }),
    );

    const rejectRes = await adminWishesBulkPATCH(
      makeRequest("/api/admin/wishes", {
        method: "PATCH",
        cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
        body: { action: "reject" },
      }),
    );
    expect(rejectRes.status).toBe(200);
    expect(await rejectRes.json()).toEqual({
      action: "reject",
      status: "rejected",
      updated_count: 1,
    });
    expect(sentEmails).toHaveLength(0);
  });
});
