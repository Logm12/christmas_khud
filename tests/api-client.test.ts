import { describe, expect, it, vi } from "vitest";
import {
  createApiClient,
  createFetchTransport,
  createMockApiTransport,
} from "@/lib/client";
import {
  ApiError,
  REVEAL_AT_ISO,
  parseAdminBulkEmailResponse,
  parsePublicWishItem,
  toIdempotencyKey,
  toWishId,
  type CreateWishRequest,
} from "@/shared/contracts";

function makeWishPayload(
  overrides: Partial<CreateWishRequest> = {}
): CreateWishRequest {
  return {
    title: "Lời chúc mùa đông",
    message: "Chúc cậu một kỳ nghỉ thật ấm áp và nhiều niềm vui.",
    sender_nickname: "Hoa Tuyết",
    sender_real_name: "Nguyễn Gia Bảo",
    recipient_nickname: "Ánh Đèn",
    recipient_real_name: "Trần Hải Yến",
    recipient_email: "haiyen.fictional@example.test",
    sender_consent_reveal: true,
    ...overrides,
  };
}

describe("mock adapter isolation & transport", () => {
  it("throws when mock adapter or mock client is initialized in production", () => {
    expect(() =>
      createMockApiTransport({ nodeEnv: "production" })
    ).toThrowError(/disabled in production/i);

    expect(() =>
      createApiClient({
        useMock: true,
        mockOptions: { nodeEnv: "production" },
      })
    ).toThrowError(/disabled in production/i);
  });

  it("uses same-origin /api and cache: no-store without retrying failed POSTs", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: "INTERNAL_ERROR", message: "Server down" },
        }),
        {
          status: 500,
          headers: { "content-type": "application/json" },
        }
      )
    );

    const client = createApiClient({
      transport: createFetchTransport({ fetchImpl: fetchMock }),
    });

    await expect(client.createWish(makeWishPayload())).rejects.toMatchObject({
      code: "INTERNAL_ERROR",
      status: 500,
    });

    // Must not automatically retry non-idempotent/write failures
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/wishes");
    expect(init?.cache).toBe("no-store");
    expect(init?.method).toBe("POST");
    const headers = init?.headers as Record<string, string>;
    expect(headers["Idempotency-Key"]).toBeTruthy();
  });
});

describe("API error handling & cancellation", () => {
  it.each([
    [400, "VALIDATION_ERROR"],
    [422, "CONTENT_BLOCKED"],
    [401, "UNAUTHENTICATED"],
    [403, "FORBIDDEN"],
    [404, "NOT_FOUND"],
    [409, "CONFLICT"],
    [429, "RATE_LIMITED"],
    [500, "INTERNAL_ERROR"],
  ] as const)("maps HTTP %i with %s envelope into ApiError", async (status, code) => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({ error: { code, message: "Error message" } }),
        { status, headers: { "content-type": "application/json" } }
      )
    );
    const client = createApiClient({
      transport: createFetchTransport({ fetchImpl: fetchMock }),
    });

    await expect(client.getConfig()).rejects.toMatchObject({
      code,
      status,
    });
  });

  it("handles network failures, malformed JSON, and AbortSignal cancellation", async () => {
    const networkFetch = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new TypeError("Failed to fetch"));
    const networkClient = createApiClient({
      transport: createFetchTransport({ fetchImpl: networkFetch }),
    });

    await expect(networkClient.getConfig()).rejects.toMatchObject({
      code: "NETWORK_ERROR",
      status: 0,
      isNetworkError: true,
    });

    const badJsonFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response("{invalid-json", {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );
    const badJsonClient = createApiClient({
      transport: createFetchTransport({ fetchImpl: badJsonFetch }),
    });
    await expect(badJsonClient.getConfig()).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
    });

    const controller = new AbortController();
    controller.abort();
    const mockClient = createApiClient({
      useMock: true,
      mockOptions: { nodeEnv: "test" },
    });
    await expect(
      mockClient.getConfig({ signal: controller.signal })
    ).rejects.toMatchObject({
      code: "ABORTED",
      isAborted: true,
    });
  });
});

describe("pagination, idempotency, and likes", () => {
  it("paginates approved wishes descending and excludes pending wishes", async () => {
    const client = createApiClient({
      useMock: true,
      mockOptions: {
        nodeEnv: "test",
        now: () => new Date("2026-12-06T12:00:00Z"),
      },
    });

    const page1 = await client.listWishes({ limit: 2 });
    expect(page1.items).toHaveLength(2);
    expect(page1.next_cursor).toBeTruthy();

    const page2 = await client.listWishes({
      cursor: page1.next_cursor ?? undefined,
      limit: 2,
    });
    expect(page2.items).toHaveLength(1);
    expect(page2.next_cursor).toBeNull();

    const allIds = [...page1.items, ...page2.items].map((w) => w.id);
    // 3 approved items in fixture; pending item 1111...1104 is excluded
    expect(allIds).toEqual([
      toWishId("11111111-1111-4111-8111-111111111103"),
      toWishId("11111111-1111-4111-8111-111111111102"),
      toWishId("11111111-1111-4111-8111-111111111101"),
    ]);
  });

  it("enforces idempotency replay and 409 conflict on createWish and reportWish", async () => {
    const client = createApiClient({
      useMock: true,
      mockOptions: { nodeEnv: "test" },
    });

    const key = toIdempotencyKey("idem-wish-1");
    const payload = makeWishPayload();
    const first = await client.createWish(payload, { idempotencyKey: key });
    const replay = await client.createWish(payload, { idempotencyKey: key });
    expect(replay).toEqual(first);
    expect(first.status).toBe("pending");

    await expect(
      client.createWish(makeWishPayload({ title: "Different title" }), {
        idempotencyKey: key,
      })
    ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });

    const approvedWishId = toWishId("11111111-1111-4111-8111-111111111101");
    const reportKey = toIdempotencyKey("idem-report-1");
    const r1 = await client.reportWish(
      approvedWishId,
      { reason: "spam" },
      { idempotencyKey: reportKey }
    );
    const rReplay = await client.reportWish(
      approvedWishId,
      { reason: "spam" },
      { idempotencyKey: reportKey }
    );
    expect(r1).toEqual({ status: "received" });
    expect(rReplay).toEqual(r1);
  });

  it("handles idempotent like and unlike without double-counting", async () => {
    const client = createApiClient({
      useMock: true,
      mockOptions: { nodeEnv: "test" },
    });

    const wishId = toWishId("11111111-1111-4111-8111-111111111101");
    const liked1 = await client.likeWish(wishId);
    const liked2 = await client.likeWish(wishId);
    expect(liked1).toEqual({ liked: true, like_count: 15 });
    expect(liked2).toEqual({ liked: true, like_count: 15 });

    const unliked1 = await client.unlikeWish(wishId);
    const unliked2 = await client.unlikeWish(wishId);
    expect(unliked1).toEqual({ liked: false, like_count: 14 });
    expect(unliked2).toEqual({ liked: false, like_count: 14 });
  });
});

describe("reveal boundaries & recipient privacy", () => {
  it("keeps revealed=false and real names null 1s before 2026-12-24 00:00 ICT", async () => {
    const client = createApiClient({
      useMock: true,
      mockOptions: {
        nodeEnv: "test",
        now: () => new Date("2026-12-23T16:59:59Z"),
      },
    });

    const config = await client.getConfig();
    expect(config.reveal_at).toBe(REVEAL_AT_ISO);
    expect(config.server_time).toBe("2026-12-23T16:59:59.000Z");
    expect(config.revealed).toBe(false);
    expect(config.donation.enabled).toBe(false);

    const wall = await client.listWishes();
    for (const item of wall.items) {
      expect(item.revealed).toBe(false);
      expect(item.sender_real_name).toBeNull();
      expect(item.recipient_real_name).toBeNull();
      expect("recipient_email" in item).toBe(false);
    }
  });

  it("reveals at exact 2026-12-23T17:00:00Z only when backend-authorized, and keeps post-reveal wishes pending", async () => {
    let currentTime = new Date("2026-12-23T17:00:00Z");
    const client = createApiClient({
      useMock: true,
      mockOptions: {
        nodeEnv: "test",
        now: () => currentTime,
      },
    });

    const configAtReveal = await client.getConfig();
    expect(configAtReveal.revealed).toBe(true);

    currentTime = new Date("2026-12-23T17:00:01Z");
    const wall = await client.listWishes();

    const verifiedWish = wall.items.find(
      (w) => w.id === toWishId("11111111-1111-4111-8111-111111111101")
    );
    const pendingConsentWish = wall.items.find(
      (w) => w.id === toWishId("11111111-1111-4111-8111-111111111102")
    );

    expect(verifiedWish?.revealed).toBe(true);
    expect(verifiedWish?.sender_real_name).toBe("Nguyễn Minh Khôi");
    expect(verifiedWish?.recipient_real_name).toBe("Trần Thảo Vy");

    // Independent recipient consent not verified => recipient_real_name stays null
    expect(pendingConsentWish?.revealed).toBe(true);
    expect(pendingConsentWish?.sender_real_name).toBe("Phạm Gia Huy");
    expect(pendingConsentWish?.recipient_real_name).toBeNull();

    // Post-reveal submission still starts pending and does not appear on wall immediately
    const postRevealCreated = await client.createWish(
      makeWishPayload({ title: "Gửi sau thời điểm reveal" })
    );
    expect(postRevealCreated.status).toBe("pending");
    const wallAfterSubmit = await client.listWishes();
    expect(
      wallAfterSubmit.items.some((w) => w.id === postRevealCreated.id)
    ).toBe(false);
  });

  it("rejects leaked recipient_email or pre-reveal real names at the contract boundary", () => {
    expect(() =>
      parsePublicWishItem({
        id: "11111111-1111-4111-8111-111111111101",
        title: "Test",
        message: "Test message",
        sender_nickname: "A",
        recipient_nickname: "B",
        sender_real_name: null,
        recipient_real_name: null,
        recipient_email: "leak@example.test",
        like_count: 0,
        liked: false,
        published_at: "2026-12-05T08:30:00Z",
        revealed: false,
      })
    ).toThrow(ApiError);

    expect(() =>
      parsePublicWishItem({
        id: "11111111-1111-4111-8111-111111111101",
        title: "Test",
        message: "Test message",
        sender_nickname: "A",
        recipient_nickname: "B",
        sender_real_name: "Leaked Real Name",
        recipient_real_name: null,
        like_count: 0,
        liked: false,
        published_at: "2026-12-05T08:30:00Z",
        revealed: false,
      })
    ).toThrow(ApiError);
  });
});

describe("admin bulk wish moderation (mock adapter)", () => {
  it("requires admin auth and bulk approves or rejects all pending wishes", async () => {
    const client = createApiClient({
      useMock: true,
      mockOptions: { nodeEnv: "test" },
    });

    await expect(
      client.adminBulkModerateWishes({ action: "approve" })
    ).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
      status: 401,
    });

    await client.adminLogin({
      username: "admin",
      password: "winter-lights-mock",
    });

    const approveRes = await client.adminBulkModerateWishes({
      action: "approve",
    });
    expect(approveRes).toEqual({
      action: "approve",
      status: "approved",
      updated_count: 1,
    });

    await client.createWish(makeWishPayload({ title: "Pending A" }));
    await client.createWish(makeWishPayload({ title: "Pending B" }));

    const rejectRes = await client.adminBulkModerateWishes({
      action: "reject",
    });
    expect(rejectRes).toEqual({
      action: "reject",
      status: "rejected",
      updated_count: 2,
    });

    const pendingAfter = await client.adminListWishes({ status: "pending" });
    expect(pendingAfter.items).toHaveLength(0);
  });
});

describe("admin bulk email actions (mock adapter & contract parser)", () => {
  it("validates AdminBulkEmailResponse shape strictly", () => {
    expect(
      parseAdminBulkEmailResponse({
        kind: "resend_consent",
        eligible_count: 3,
        sent_count: 2,
        skipped_count: 0,
        failed_count: 1,
      })
    ).toEqual({
      kind: "resend_consent",
      eligible_count: 3,
      sent_count: 2,
      skipped_count: 0,
      failed_count: 1,
    });

    expect(() =>
      parseAdminBulkEmailResponse({
        kind: "invalid",
        eligible_count: 1,
        sent_count: 1,
        skipped_count: 0,
        failed_count: 0,
      })
    ).toThrow(ApiError);

    expect(() =>
      parseAdminBulkEmailResponse({
        kind: "reveal_notification",
        eligible_count: -1,
        sent_count: 0,
        skipped_count: 0,
        failed_count: 0,
      })
    ).toThrow(ApiError);
  });

  it("requires admin auth, blocks reveal emails before reveal_at, and sends after reveal_at", async () => {
    let now = new Date("2026-12-23T16:59:59Z");
    const client = createApiClient({
      useMock: true,
      mockOptions: {
        nodeEnv: "test",
        now: () => now,
      },
    });

    await expect(
      client.adminSendBulkEmails({ kind: "resend_consent" })
    ).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
      status: 401,
    });

    await client.adminLogin({
      username: "admin",
      password: "winter-lights-mock",
    });

    const resendRes = await client.adminSendBulkEmails({
      kind: "resend_consent",
    });
    expect(resendRes.kind).toBe("resend_consent");
    expect(resendRes.eligible_count).toBeGreaterThanOrEqual(0);
    expect(resendRes.sent_count).toBe(resendRes.eligible_count);

    await expect(
      client.adminSendBulkEmails({ kind: "reveal_notification" })
    ).rejects.toMatchObject({
      code: "CONFLICT",
      status: 409,
    });

    now = new Date("2026-12-23T17:00:05Z");
    const revealRes = await client.adminSendBulkEmails({
      kind: "reveal_notification",
    });
    expect(revealRes.kind).toBe("reveal_notification");
    expect(revealRes.eligible_count).toBeGreaterThan(0);
    expect(revealRes.sent_count).toBe(revealRes.eligible_count);
    expect(revealRes.failed_count).toBe(0);
  });
});
