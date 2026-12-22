import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  isApiErrorEnvelope,
  parseAdminReportListResponse,
  parseAdminReportModerationResponse,
  parseAdminSessionResponse,
  parseAdminWishBulkModerationResponse,
  parseAdminWishListResponse,
  parseAdminWishModerationResponse,
  parseCampaignConfig,
  parseCreateReportResponse,
  parseCreateWishResponse,
  parseLikeWishResponse,
  parseWishListResponse,
} from "@/shared/contracts";
import { POST as adminLoginPOST } from "@/app/api/admin/login/route";
import { POST as adminLogoutPOST } from "@/app/api/admin/logout/route";
import { PATCH as adminReportResolvePATCH } from "@/app/api/admin/reports/[wishId]/route";
import { GET as adminReportsGET } from "@/app/api/admin/reports/route";
import { GET as adminSessionGET } from "@/app/api/admin/session/route";
import { PATCH as adminWishModeratePATCH } from "@/app/api/admin/wishes/[id]/route";
import {
  GET as adminWishesGET,
  PATCH as adminWishesBulkPATCH,
} from "@/app/api/admin/wishes/route";
import { GET as configGET } from "@/app/api/config/route";
import {
  DELETE as wishLikeDELETE,
  PUT as wishLikePUT,
} from "@/app/api/wishes/[id]/like/route";
import { POST as wishReportsPOST } from "@/app/api/wishes/[id]/reports/route";
import { GET as wishesGET, POST as wishesPOST } from "@/app/api/wishes/route";
import {
  ADMIN_COOKIE_NAME,
  encodeAdminSessionCookie,
} from "@/lib/server/auth";
import { setClockForTesting } from "@/lib/server/clock";
import { setBackendStoreForTesting } from "@/lib/server/store";
import {
  createSignedVisitorCookieValue,
  VISITOR_COOKIE_NAME,
} from "@/lib/server/visitor";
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
    headers.set("x-forwarded-for", options.ip);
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

function extractCookieValue(
  response: Response,
  cookieName: string,
): string | null {
  const setCookie = response.headers.get("set-cookie");
  if (!setCookie) return null;
  const regex = new RegExp(`${cookieName}=([^;]+)`);
  const match = setCookie.match(regex);
  return match?.[1] ?? null;
}

function validWishBody(overrides: Record<string, unknown> = {}) {
  return {
    title: "Gửi Mây Mùa Đông",
    message: "Chúc cậu một mùa đông ấm áp và thi cuối kỳ thật tốt.",
    sender_nickname: "Nắng Sớm",
    sender_real_name: "Nguyễn Minh Khôi",
    recipient_nickname: "Mây Mùa Đông",
    recipient_real_name: "Trần Thảo Vy",
    recipient_email: "thaovy.private@example.test",
    sender_consent_reveal: true,
    ...overrides,
  };
}

let store: InMemoryBackendStore;
let adminToken: string;
let adminCookie: string;

beforeEach(() => {
  store = new InMemoryBackendStore();
  setBackendStoreForTesting(store);
  setClockForTesting(() => new Date("2026-12-06T12:00:00.000Z"));
  const seeded = store.seedAdmin({
    username: "mod_lead",
    email: "lead@vnuis.edu.vn",
    password: "StrongPassword!123",
  });
  adminToken = seeded.token;
  adminCookie = encodeAdminSessionCookie({ accessToken: adminToken });
  delete process.env.REVEAL_RECIPIENT_ENABLED;
  delete process.env.DONATION_ENABLED;
});

afterEach(() => {
  setClockForTesting(null);
  setBackendStoreForTesting(null);
});

describe("P0-1: Public Config & Server Reveal Clock (2026-12-23T17:00:00Z)", () => {
  it("passes FE parseCampaignConfig, enforces no-store, disables donation by default, flips at exact reveal_at", async () => {
    setClockForTesting(() => new Date("2026-12-23T16:59:59.000Z"));
    const resBefore = await configGET(makeRequest("/api/config"));
    expect(resBefore.status).toBe(200);
    expect(resBefore.headers.get("cache-control")).toContain("no-store");

    const before = parseCampaignConfig(await resBefore.json());
    expect(before.reveal_at).toBe("2026-12-23T17:00:00.000Z");
    expect(before.revealed).toBe(false);
    expect(before.donation).toEqual({
      enabled: false,
      qr_image_url: null,
      recipient_unit: null,
      account_holder: null,
      transfer_note: null,
      official_source_url: null,
    });

    setClockForTesting(() => new Date("2026-12-23T17:00:00.000Z"));
    const exact = parseCampaignConfig(
      await (await configGET(makeRequest("/api/config"))).json(),
    );
    expect(exact.revealed).toBe(true);
  });
});

describe("P0-2: Wish Submission, Validation, Keyword Filter, Idempotency & Rate Limit", () => {
  it("submits valid wish as pending, replays same Idempotency-Key, rejects conflict with 409", async () => {
    const body = validWishBody();
    const res1 = await wishesPOST(
      makeRequest("/api/wishes", {
        method: "POST",
        headers: { "idempotency-key": "wish-idem-key-0001" },
        body,
      }),
    );
    expect(res1.status).toBe(201);
    const data1 = parseCreateWishResponse(await res1.json());
    expect(data1.status).toBe("pending");

    // Verify recipient_consent_status initialized to "pending" when recipient_email provided
    expect(store.wishes.get(data1.id)?.recipient_consent_status).toBe("pending");

    const vid = extractCookieValue(res1, VISITOR_COOKIE_NAME);
    expect(vid).toMatch(/^[a-f0-9]{64}\.[a-f0-9]{32}$/);

    // Replay same key + same body -> same ID, no duplicate row
    const res2 = await wishesPOST(
      makeRequest("/api/wishes", {
        method: "POST",
        headers: { "idempotency-key": "wish-idem-key-0001" },
        cookies: { [VISITOR_COOKIE_NAME]: vid! },
        body,
      }),
    );
    expect(res2.status).toBe(201);
    const data2 = parseCreateWishResponse(await res2.json());
    expect(data2.id).toBe(data1.id);
    expect(store.wishes.size).toBe(1);

    // Same key + different body -> 409 CONFLICT
    const resConflict = await wishesPOST(
      makeRequest("/api/wishes", {
        method: "POST",
        headers: { "idempotency-key": "wish-idem-key-0001" },
        cookies: { [VISITOR_COOKIE_NAME]: vid! },
        body: validWishBody({ title: "Tiêu đề khác" }),
      }),
    );
    expect(resConflict.status).toBe(409);
    const conflictJson = await resConflict.json();
    expect(isApiErrorEnvelope(conflictJson)).toBe(true);
    expect(conflictJson.error.code).toBe("CONFLICT");
  });

  it("blocks profanity/mass-assignment and sets not_requested when recipient_email is omitted", async () => {
    // Mass-assignment attempt injecting recipient_consent_status="verified" & status="approved"
    const resMass = await wishesPOST(
      makeRequest("/api/wishes", {
        method: "POST",
        headers: { "idempotency-key": "wish-mass-assign-01" },
        body: validWishBody({
          status: "approved",
          recipient_consent_status: "verified",
        }),
      }),
    );
    expect(resMass.status).toBe(422);
    expect((await resMass.json()).error.code).toBe("VALIDATION_ERROR");

    // Profanity blocked with neutral 422 CONTENT_BLOCKED
    const resBlocked = await wishesPOST(
      makeRequest("/api/wishes", {
        method: "POST",
        headers: { "idempotency-key": "wish-blocked-0001" },
        body: validWishBody({ message: "Nội dung đ.ị.t m.ẹ bị cấm" }),
      }),
    );
    expect(resBlocked.status).toBe(422);
    const blockedJson = await resBlocked.json();
    expect(isApiErrorEnvelope(blockedJson)).toBe(true);
    expect(blockedJson.error.code).toBe("CONTENT_BLOCKED");
    expect(blockedJson.error.message.toLowerCase()).not.toContain("dit");

    // Omitting recipient_email -> recipient_consent_status = "not_requested"
    const resNoEmail = await wishesPOST(
      makeRequest("/api/wishes", {
        method: "POST",
        headers: { "idempotency-key": "wish-no-email-0001" },
        ip: "10.0.1.9",
        body: validWishBody({ recipient_email: null }),
      }),
    );
    expect(resNoEmail.status).toBe(201);
    const parsedNoEmail = parseCreateWishResponse(await resNoEmail.json());
    expect(store.wishes.get(parsedNoEmail.id)?.recipient_consent_status).toBe(
      "not_requested",
    );
  });

  it("enforces rate limit (3 wishes / 5 min / browser) with 429 and Retry-After", async () => {
    const vid = createSignedVisitorCookieValue("a".repeat(64));
    for (let i = 1; i <= 3; i += 1) {
      const res = await wishesPOST(
        makeRequest("/api/wishes", {
          method: "POST",
          headers: { "idempotency-key": `wish-rl-key-000${i}` },
          cookies: { [VISITOR_COOKIE_NAME]: vid },
          ip: "10.0.0.10",
          body: validWishBody({ title: `Lời chúc ${i}` }),
        }),
      );
      expect(res.status).toBe(201);
    }

    const res4 = await wishesPOST(
      makeRequest("/api/wishes", {
        method: "POST",
        headers: { "idempotency-key": "wish-rl-key-0004" },
        cookies: { [VISITOR_COOKIE_NAME]: vid },
        ip: "10.0.0.10",
        body: validWishBody({ title: "Lời chúc 4" }),
      }),
    );
    expect(res4.status).toBe(429);
    expect(res4.headers.get("retry-after")).toBeTruthy();
    expect((await res4.json()).error.code).toBe("RATE_LIMITED");
  });
});

describe("P0-3: Public Wall Zero-Leak (Real Names & Email) & Independent Recipient Consent", () => {
  it("never leaks real names before reveal, never leaks recipient_email, and respects independent recipient consent", async () => {
    // Wish 1: recipient consent will be verified independently
    const createRes1 = await wishesPOST(
      makeRequest("/api/wishes", {
        method: "POST",
        headers: { "idempotency-key": "wall-wish-000001" },
        ip: "10.1.0.1",
        body: validWishBody({
          sender_real_name: "SecretSenderOne",
          recipient_real_name: "SecretRecipientVerified",
          recipient_email: "verified.secret@example.test",
        }),
      }),
    );
    const wish1Id = parseCreateWishResponse(await createRes1.json()).id;
    // Simulate backend independent recipient verification
    store.wishes.get(wish1Id)!.recipient_consent_status = "verified";

    // Wish 2: recipient consent stays pending
    const createRes2 = await wishesPOST(
      makeRequest("/api/wishes", {
        method: "POST",
        headers: { "idempotency-key": "wall-wish-000002" },
        ip: "10.1.0.2",
        body: validWishBody({
          sender_real_name: "SecretSenderTwo",
          recipient_real_name: "SecretRecipientUnverified",
          recipient_email: "pending.secret@example.test",
        }),
      }),
    );
    const wish2Id = parseCreateWishResponse(await createRes2.json()).id;

    // Approve both wishes
    for (const id of [wish1Id, wish2Id]) {
      const approveRes = await adminWishModeratePATCH(
        makeRequest(`/api/admin/wishes/${id}`, {
          method: "PATCH",
          cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
          body: { action: "approve" },
        }),
        { params: Promise.resolve({ id }) },
      );
      expect(approveRes.status).toBe(200);
      expect(parseAdminWishModerationResponse(await approveRes.json()).status).toBe(
        "approved",
      );
    }

    // 1 second BEFORE reveal_at: nicknames visible, ZERO real names or emails in raw response!
    setClockForTesting(() => new Date("2026-12-23T16:59:59.000Z"));
    const wallBeforeRes = await wishesGET(makeRequest("/api/wishes"));
    expect(wallBeforeRes.headers.get("cache-control")).toContain("no-store");
    const rawBeforeText = await wallBeforeRes.text();
    expect(rawBeforeText).not.toContain("SecretSenderOne");
    expect(rawBeforeText).not.toContain("SecretRecipientVerified");
    expect(rawBeforeText).not.toContain("SecretSenderTwo");
    expect(rawBeforeText).not.toContain("SecretRecipientUnverified");
    expect(rawBeforeText).not.toContain("verified.secret@example.test");
    expect(rawBeforeText).not.toContain("pending.secret@example.test");

    const wallBefore = parseWishListResponse(JSON.parse(rawBeforeText));
    expect(wallBefore.items).toHaveLength(2);
    expect(wallBefore.items[0]!.sender_nickname).toBe("Nắng Sớm");
    expect(wallBefore.items[0]!.sender_real_name).toBeNull();
    expect(wallBefore.items[0]!.recipient_real_name).toBeNull();
    expect(wallBefore.items[0]!.revealed).toBe(false);

    // At EXACT reveal_at (2026-12-23T17:00:00Z):
    // - wish1 reveals BOTH real names (sender consented + recipient verified)
    // - wish2 reveals ONLY sender_real_name (recipient still pending -> null!)
    // - recipient_email STILL NEVER present!
    setClockForTesting(() => new Date("2026-12-23T17:00:00.000Z"));
    const wallAfterRes = await wishesGET(makeRequest("/api/wishes"));
    const rawAfterText = await wallAfterRes.text();
    expect(rawAfterText).not.toContain("verified.secret@example.test");
    expect(rawAfterText).not.toContain("pending.secret@example.test");

    const wallAfter = parseWishListResponse(JSON.parse(rawAfterText));
    const item1 = wallAfter.items.find((w) => w.id === wish1Id)!;
    const item2 = wallAfter.items.find((w) => w.id === wish2Id)!;

    expect(item1.sender_real_name).toBe("SecretSenderOne");
    expect(item1.recipient_real_name).toBe("SecretRecipientVerified");
    expect(item1.revealed).toBe(true);

    expect(item2.sender_real_name).toBe("SecretSenderTwo");
    expect(item2.recipient_real_name).toBeNull();
    expect(item2.revealed).toBe(true);

    // Admin list exposes `has_recipient_email: true` and NEVER raw email
    const adminWishesRes = await adminWishesGET(
      makeRequest("/api/admin/wishes?status=approved", {
        cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
      }),
    );
    const adminWishesRaw = await adminWishesRes.text();
    expect(adminWishesRaw).not.toContain("verified.secret@example.test");
    const adminWishes = parseAdminWishListResponse(JSON.parse(adminWishesRaw));
    expect(adminWishes.items).toHaveLength(2);
    expect(adminWishes.items[0]!.has_recipient_email).toBe(true);

    // Soft-delete scrubs all PII (real names + email + message)
    const delRes = await adminWishModeratePATCH(
      makeRequest(`/api/admin/wishes/${wish1Id}`, {
        method: "PATCH",
        cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
        body: { action: "delete" },
      }),
      { params: Promise.resolve({ id: wish1Id }) },
    );
    expect(parseAdminWishModerationResponse(await delRes.json())).toEqual({
      id: wish1Id,
      status: "deleted",
    });
    expect(store.wishes.get(wish1Id)?.sender_real_name).toBe("[deleted]");
    expect(store.wishes.get(wish1Id)?.recipient_real_name).toBe("[deleted]");
    expect(store.wishes.get(wish1Id)?.recipient_email).toBeNull();
  });
});

describe("P0-4: Likes Idempotency, Reports, Atomic Resolution & FE Parser Compatibility", () => {
  it("handles idempotent like/unlike, reports without auto-hide, and atomic resolution passing all FE parsers", async () => {
    const createRes = await wishesPOST(
      makeRequest("/api/wishes", {
        method: "POST",
        headers: { "idempotency-key": "like-report-wish-01" },
        body: validWishBody({
          message: "Nội dung cần kiểm tra <script>alert(1)</script>",
        }),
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

    const v1 = createSignedVisitorCookieValue("1".repeat(64));
    const v2 = createSignedVisitorCookieValue("2".repeat(64));
    const v3 = createSignedVisitorCookieValue("3".repeat(64));

    // Idempotent PUT like x2
    const put1 = parseLikeWishResponse(
      await (
        await wishLikePUT(
          makeRequest(`/api/wishes/${wishId}/like`, {
            method: "PUT",
            cookies: { [VISITOR_COOKIE_NAME]: v1 },
          }),
          { params: Promise.resolve({ id: wishId }) },
        )
      ).json(),
    );
    expect(put1).toEqual({ liked: true, like_count: 1 });

    const put1Repeat = parseLikeWishResponse(
      await (
        await wishLikePUT(
          makeRequest(`/api/wishes/${wishId}/like`, {
            method: "PUT",
            cookies: { [VISITOR_COOKIE_NAME]: v1 },
          }),
          { params: Promise.resolve({ id: wishId }) },
        )
      ).json(),
    );
    expect(put1Repeat).toEqual({ liked: true, like_count: 1 });

    // Visitor 2 likes -> 2, Visitor 1 unlikes x2 -> 1
    await wishLikePUT(
      makeRequest(`/api/wishes/${wishId}/like`, {
        method: "PUT",
        cookies: { [VISITOR_COOKIE_NAME]: v2 },
      }),
      { params: Promise.resolve({ id: wishId }) },
    );
    const del1 = parseLikeWishResponse(
      await (
        await wishLikeDELETE(
          makeRequest(`/api/wishes/${wishId}/like`, {
            method: "DELETE",
            cookies: { [VISITOR_COOKIE_NAME]: v1 },
          }),
          { params: Promise.resolve({ id: wishId }) },
        )
      ).json(),
    );
    expect(del1).toEqual({ liked: false, like_count: 1 });

    // 3 reports from 3 browsers -> MUST NOT auto-hide
    const rep1Res = await wishReportsPOST(
      makeRequest(`/api/wishes/${wishId}/reports`, {
        method: "POST",
        headers: { "idempotency-key": "report-key-00001" },
        cookies: { [VISITOR_COOKIE_NAME]: v1 },
        body: { reason: "spam" },
      }),
      { params: Promise.resolve({ id: wishId }) },
    );
    expect(rep1Res.status).toBe(201);
    expect(parseCreateReportResponse(await rep1Res.json())).toEqual({
      status: "received",
    });

    // Duplicate open report from v1 -> 409
    const rep1Dup = await wishReportsPOST(
      makeRequest(`/api/wishes/${wishId}/reports`, {
        method: "POST",
        headers: { "idempotency-key": "report-key-00001-dup" },
        cookies: { [VISITOR_COOKIE_NAME]: v1 },
        body: { reason: "attack" },
      }),
      { params: Promise.resolve({ id: wishId }) },
    );
    expect(rep1Dup.status).toBe(409);

    await wishReportsPOST(
      makeRequest(`/api/wishes/${wishId}/reports`, {
        method: "POST",
        headers: { "idempotency-key": "report-key-00002" },
        cookies: { [VISITOR_COOKIE_NAME]: v2 },
        body: { reason: "other", details: "Chứa thẻ script" },
      }),
      { params: Promise.resolve({ id: wishId }) },
    );
    await wishReportsPOST(
      makeRequest(`/api/wishes/${wishId}/reports`, {
        method: "POST",
        headers: { "idempotency-key": "report-key-00003" },
        cookies: { [VISITOR_COOKIE_NAME]: v3 },
        body: { reason: "inappropriate" },
      }),
      { params: Promise.resolve({ id: wishId }) },
    );
    expect(store.wishes.get(wishId)?.status).toBe("approved");

    // Admin reports list passes FE `parseAdminReportListResponse` & never leaks reporter_hash
    const adminRepRes = await adminReportsGET(
      makeRequest("/api/admin/reports", {
        cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
      }),
    );
    const adminRepRaw = await adminRepRes.text();
    expect(adminRepRaw).not.toContain("reporter_hash");
    const adminRepParsed = parseAdminReportListResponse(JSON.parse(adminRepRaw));
    expect(adminRepParsed.items).toHaveLength(1);
    expect(adminRepParsed.items[0]!.reports).toHaveLength(3);
    expect(adminRepParsed.items[0]!.wish.open_report_count).toBe(3);

    // Atomic resolution passes FE `parseAdminReportModerationResponse`
    const resolveRes = await adminReportResolvePATCH(
      makeRequest(`/api/admin/reports/${wishId}`, {
        method: "PATCH",
        cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
        body: { action: "hide" },
      }),
      { params: Promise.resolve({ wishId }) },
    );
    expect(resolveRes.status).toBe(200);
    expect(parseAdminReportModerationResponse(await resolveRes.json())).toEqual({
      wish_id: wishId,
      status: "hidden",
      resolved_count: 3,
    });
  });
});

describe("P0-5: Admin Auth, Allowlist, Pagination & Brute-Force Protection", () => {
  it("supports login by username or email, enforces 401/403, paginates wall, and rate-limits login", async () => {
    expect((await adminSessionGET(makeRequest("/api/admin/session"))).status).toBe(401);

    // Non-allowlisted user -> 403
    const outsider = store.seedAdmin({
      username: "outsider",
      email: "outsider@vnuis.edu.vn",
      password: "Password!1",
      inAllowlist: false,
    });
    expect(
      (
        await adminSessionGET(
          makeRequest("/api/admin/session", {
            cookies: {
              [ADMIN_COOKIE_NAME]: encodeAdminSessionCookie({
                accessToken: outsider.token,
              }),
            },
          }),
        )
      ).status,
    ).toBe(403);

    // Login by short username passes FE `parseAdminSessionResponse`
    const loginRes = await adminLoginPOST(
      makeRequest("/api/admin/login", {
        method: "POST",
        ip: "10.2.0.1",
        body: { username: "mod_lead", password: "StrongPassword!123" },
      }),
    );
    expect(loginRes.status).toBe(200);
    expect(parseAdminSessionResponse(await loginRes.json())).toEqual({
      authenticated: true,
      username: "mod_lead",
    });
    const sessionCookie = extractCookieValue(loginRes, ADMIN_COOKIE_NAME);
    expect(sessionCookie).toBeTruthy();

    // Logout -> 204 & invalidates session
    const logoutRes = await adminLogoutPOST(
      makeRequest("/api/admin/logout", {
        method: "POST",
        cookies: { [ADMIN_COOKIE_NAME]: sessionCookie! },
      }),
    );
    expect(logoutRes.status).toBe(204);
    expect(
      (
        await adminSessionGET(
          makeRequest("/api/admin/session", {
            cookies: { [ADMIN_COOKIE_NAME]: sessionCookie! },
          }),
        )
      ).status,
    ).toBe(401);

    // Login by email also succeeds
    const loginByEmail = await adminLoginPOST(
      makeRequest("/api/admin/login", {
        method: "POST",
        ip: "10.2.0.2",
        body: { username: "lead@vnuis.edu.vn", password: "StrongPassword!123" },
      }),
    );
    expect(loginByEmail.status).toBe(200);

    // Cursor pagination over 5 approved wishes (limit=2 -> 3 pages, 5 unique items)
    for (let i = 1; i <= 5; i += 1) {
      const res = await wishesPOST(
        makeRequest("/api/wishes", {
          method: "POST",
          headers: { "idempotency-key": `page-wish-key-000${i}` },
          cookies: {
            [VISITOR_COOKIE_NAME]: createSignedVisitorCookieValue(
              `${i}`.repeat(64),
            ),
          },
          ip: `10.5.0.${i}`,
          body: validWishBody({ title: `Wish ${i}` }),
        }),
      );
      const id = parseCreateWishResponse(await res.json()).id;
      await adminWishModeratePATCH(
        makeRequest(`/api/admin/wishes/${id}`, {
          method: "PATCH",
          cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
          body: { action: "approve" },
        }),
        { params: Promise.resolve({ id }) },
      );
    }

    const collected: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const url = cursor
        ? `/api/wishes?limit=2&cursor=${encodeURIComponent(cursor)}`
        : "/api/wishes?limit=2";
      const json = parseWishListResponse(
        await (await wishesGET(makeRequest(url))).json(),
      );
      for (const item of json.items) collected.push(item.id);
      cursor = json.next_cursor;
      pages += 1;
    } while (cursor);
    expect(pages).toBe(3);
    expect(new Set(collected).size).toBe(5);

    // Brute-force login rate limit (5 attempts on fresh IP+identifier -> 6th returns 429)
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const fail = await adminLoginPOST(
        makeRequest("/api/admin/login", {
          method: "POST",
          ip: "10.9.9.9",
          body: { username: "brute_target", password: `wrong-${attempt}` },
        }),
      );
      expect(fail.status).toBe(401);
    }
    const throttled = await adminLoginPOST(
      makeRequest("/api/admin/login", {
        method: "POST",
        ip: "10.9.9.9",
        body: { username: "brute_target", password: "StrongPassword!123" },
      }),
    );
    expect(throttled.status).toBe(429);
  });
});

describe("Admin Bulk Wish Moderation (PATCH /api/admin/wishes)", () => {
  async function createWish(key: string, ip: string, title: string) {
    const res = await wishesPOST(
      makeRequest("/api/wishes", {
        method: "POST",
        headers: { "idempotency-key": key },
        ip,
        body: validWishBody({ title }),
      }),
    );
    return parseCreateWishResponse(await res.json()).id;
  }

  it("rejects unauthenticated requests with 401 and invalid payloads with 422", async () => {
    const unauthRes = await adminWishesBulkPATCH(
      makeRequest("/api/admin/wishes", {
        method: "PATCH",
        body: { action: "approve" },
      }),
    );
    expect(unauthRes.status).toBe(401);

    const invalidActionRes = await adminWishesBulkPATCH(
      makeRequest("/api/admin/wishes", {
        method: "PATCH",
        cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
        body: { action: "delete" },
      }),
    );
    expect(invalidActionRes.status).toBe(422);
    expect((await invalidActionRes.json()).error.code).toBe("VALIDATION_ERROR");

    const extraFieldRes = await adminWishesBulkPATCH(
      makeRequest("/api/admin/wishes", {
        method: "PATCH",
        cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
        body: { action: "approve", extra: true },
      }),
    );
    expect(extraFieldRes.status).toBe(422);
    expect((await extraFieldRes.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it("approves only pending wishes, sets published_at, logs audit, and returns 0 when repeated", async () => {
    const pending1 = await createWish("bulk-app-0001", "10.30.0.1", "Pending 1");
    const pending2 = await createWish("bulk-app-0002", "10.30.0.2", "Pending 2");
    const approvedExisting = await createWish(
      "bulk-app-0003",
      "10.30.0.3",
      "Already Approved",
    );
    const hiddenExisting = await createWish(
      "bulk-app-0004",
      "10.30.0.4",
      "Already Hidden",
    );

    await adminWishModeratePATCH(
      makeRequest(`/api/admin/wishes/${approvedExisting}`, {
        method: "PATCH",
        cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
        body: { action: "approve" },
      }),
      { params: Promise.resolve({ id: approvedExisting }) },
    );
    await adminWishModeratePATCH(
      makeRequest(`/api/admin/wishes/${hiddenExisting}`, {
        method: "PATCH",
        cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
        body: { action: "approve" },
      }),
      { params: Promise.resolve({ id: hiddenExisting }) },
    );
    await adminWishModeratePATCH(
      makeRequest(`/api/admin/wishes/${hiddenExisting}`, {
        method: "PATCH",
        cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
        body: { action: "hide" },
      }),
      { params: Promise.resolve({ id: hiddenExisting }) },
    );

    const res = await adminWishesBulkPATCH(
      makeRequest("/api/admin/wishes", {
        method: "PATCH",
        cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
        body: { action: "approve" },
      }),
    );
    expect(res.status).toBe(200);
    expect(parseAdminWishBulkModerationResponse(await res.json())).toEqual({
      action: "approve",
      status: "approved",
      updated_count: 2,
    });

    expect(store.wishes.get(pending1)?.status).toBe("approved");
    expect(store.wishes.get(pending1)?.published_at).toBeTruthy();
    expect(store.wishes.get(pending2)?.status).toBe("approved");
    expect(store.wishes.get(pending2)?.published_at).toBeTruthy();
    expect(store.wishes.get(approvedExisting)?.status).toBe("approved");
    expect(store.wishes.get(hiddenExisting)?.status).toBe("hidden");

    const auditEntry = store.auditLogs.find(
      (log) => log.action === "wish.bulk_approve",
    );
    expect(auditEntry).toBeTruthy();
    expect(auditEntry?.target_id).toBeNull();
    expect(auditEntry?.metadata).toMatchObject({
      from_status: "pending",
      to_status: "approved",
      updated_count: 2,
    });

    const repeatRes = await adminWishesBulkPATCH(
      makeRequest("/api/admin/wishes", {
        method: "PATCH",
        cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
        body: { action: "approve" },
      }),
    );
    expect(repeatRes.status).toBe(200);
    expect(parseAdminWishBulkModerationResponse(await repeatRes.json())).toEqual(
      {
        action: "approve",
        status: "approved",
        updated_count: 0,
      },
    );
  });

  it("rejects only pending wishes and leaves approved/hidden wishes untouched", async () => {
    const pending1 = await createWish("bulk-rej-0001", "10.31.0.1", "Pending R1");
    const pending2 = await createWish("bulk-rej-0002", "10.31.0.2", "Pending R2");
    const approvedExisting = await createWish(
      "bulk-rej-0003",
      "10.31.0.3",
      "Keep Approved",
    );

    await adminWishModeratePATCH(
      makeRequest(`/api/admin/wishes/${approvedExisting}`, {
        method: "PATCH",
        cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
        body: { action: "approve" },
      }),
      { params: Promise.resolve({ id: approvedExisting }) },
    );

    const res = await adminWishesBulkPATCH(
      makeRequest("/api/admin/wishes", {
        method: "PATCH",
        cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
        body: { action: "reject" },
      }),
    );
    expect(res.status).toBe(200);
    expect(parseAdminWishBulkModerationResponse(await res.json())).toEqual({
      action: "reject",
      status: "rejected",
      updated_count: 2,
    });

    expect(store.wishes.get(pending1)?.status).toBe("rejected");
    expect(store.wishes.get(pending2)?.status).toBe("rejected");
    expect(store.wishes.get(approvedExisting)?.status).toBe("approved");

    const auditEntry = store.auditLogs.find(
      (log) => log.action === "wish.bulk_reject",
    );
    expect(auditEntry).toBeTruthy();
    expect(auditEntry?.target_id).toBeNull();
    expect(auditEntry?.metadata).toMatchObject({
      from_status: "pending",
      to_status: "rejected",
      updated_count: 2,
    });
  });
});
