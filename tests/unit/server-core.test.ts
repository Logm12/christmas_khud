import { afterEach, describe, expect, it } from "vitest";
import {
  getRevealAtDate,
  getRevealStatus,
  isRevealedAt,
  setClockForTesting,
} from "@/lib/server/clock";
import { assertValidOrigin } from "@/lib/server/csrf";
import { normalizeSupabaseUrl } from "@/lib/server/env";
import { hashCanonicalPayload } from "@/lib/server/hash";
import {
  checkTextModeration,
  checkWishModeration,
  normalizeForModeration,
} from "@/lib/server/keyword-filter";
import {
  decodeCursor,
  encodeCursor,
  normalizeCursorTimestamp,
  toPublicWish,
  type PublicWishSourceRow,
} from "@/lib/server/projection";
import { extractClientIp } from "@/lib/server/visitor";

afterEach(() => {
  setClockForTesting(null);
});

describe("lib/server/clock reveal boundary (2026-12-23T17:00:00Z = 2026-12-24 00:00 ICT)", () => {
  it("stays unrevealed 1s/1ms before reveal_at and reveals at exact reveal_at and +1s", () => {
    const revealAt = getRevealAtDate();
    expect(revealAt.toISOString()).toBe("2026-12-23T17:00:00.000Z");

    const minus1s = new Date("2026-12-23T16:59:59.000Z");
    const minus1ms = new Date("2026-12-23T16:59:59.999Z");
    const exact = new Date("2026-12-23T17:00:00.000Z");
    const plus1s = new Date("2026-12-23T17:00:01.000Z");

    expect(isRevealedAt(minus1s, revealAt)).toBe(false);
    expect(isRevealedAt(minus1ms, revealAt)).toBe(false);
    expect(isRevealedAt(exact, revealAt)).toBe(true);
    expect(isRevealedAt(plus1s, revealAt)).toBe(true);

    setClockForTesting(() => minus1s);
    expect(getRevealStatus().revealed).toBe(false);

    setClockForTesting(() => exact);
    expect(getRevealStatus().revealed).toBe(true);
  });
});

describe("lib/server/projection zero-leak guard", () => {
  const baseRow: PublicWishSourceRow = {
    id: "11111111-1111-4111-8111-111111111111",
    title: "Gửi Mây Mùa Đông",
    message: "Chúc cậu luôn vui vẻ!",
    sender_nickname: "Nắng Sớm",
    recipient_nickname: "Mây Mùa Đông",
    sender_real_name: "Nguyễn Minh Khôi",
    recipient_real_name: "Trần Thảo Vy",
    sender_consent_reveal: true,
    recipient_consent_status: "verified",
    status: "approved",
    like_count: 5,
    published_at: "2026-12-06T12:00:00.000Z",
  };

  it("shows nicknames only and NEVER leaks real names before reveal_at", () => {
    const projected = toPublicWish(baseRow, {
      revealed: false,
      revealRecipientEnabled: true,
      liked: true,
    });

    expect(projected.sender_nickname).toBe("Nắng Sớm");
    expect(projected.recipient_nickname).toBe("Mây Mùa Đông");
    expect(projected.sender_real_name).toBeNull();
    expect(projected.recipient_real_name).toBeNull();
    expect(projected.revealed).toBe(false);
    expect(projected.liked).toBe(true);
  });

  it("reveals sender_real_name and recipient_real_name only when independently consented", () => {
    const verified = toPublicWish(baseRow, {
      revealed: true,
      revealRecipientEnabled: true,
      liked: false,
    });
    expect(verified.sender_real_name).toBe("Nguyễn Minh Khôi");
    expect(verified.recipient_real_name).toBe("Trần Thảo Vy");
    expect(verified.revealed).toBe(true);

    // Pending / not_requested / declined recipient NEVER reveals recipient_real_name
    for (const consent of ["not_requested", "pending", "declined"] as const) {
      const res = toPublicWish(
        { ...baseRow, recipient_consent_status: consent },
        { revealed: true, revealRecipientEnabled: true, liked: false },
      );
      expect(res.sender_real_name).toBe("Nguyễn Minh Khôi");
      expect(res.recipient_real_name).toBeNull();
    }
  });

  it("respects revealRecipientEnabled=false policy flag even if recipient is verified", () => {
    const res = toPublicWish(baseRow, {
      revealed: true,
      revealRecipientEnabled: false,
      liked: false,
    });
    expect(res.sender_real_name).toBe("Nguyễn Minh Khôi");
    expect(res.recipient_real_name).toBeNull();
  });

  it("NEVER reveals real names for non-approved wishes even after reveal_at", () => {
    for (const status of ["pending", "hidden", "rejected", "deleted"] as const) {
      const projected = toPublicWish(
        { ...baseRow, status },
        { revealed: true, revealRecipientEnabled: true, liked: false },
      );
      expect(projected.sender_real_name).toBeNull();
      expect(projected.recipient_real_name).toBeNull();
      expect(projected.revealed).toBe(false);
    }
  });
});

describe("lib/server/keyword-filter", () => {
  it("allows warm Vietnamese Christmas wishes without false positives", () => {
    expect(
      checkWishModeration({
        title: "Chúc Giáng sinh an lành tới lớp MIS K21!",
        message: "Mong cậu thi cuối kỳ điểm A+ và có một mùa đông ấm áp.",
        sender_nickname: "Nắng Sớm",
        sender_real_name: "Nguyễn Minh Khôi",
        recipient_nickname: "Mây Mùa Đông",
        recipient_real_name: "Trần Thảo Vy",
      }).blocked,
    ).toBe(false);
  });

  it("blocks profanity across diacritics, case, zero-width chars, and obfuscation", () => {
    expect(normalizeForModeration("Địt   Mẹ")).toBe("dit me");
    expect(checkTextModeration("ĐỊT MẸ mày").blocked).toBe(true);
    expect(checkTextModeration("d\u200Bi\u200Bt m\u200Be").blocked).toBe(true);
    expect(checkTextModeration("d i t m e").blocked).toBe(true);
    expect(checkTextModeration("F.u.c.k you").blocked).toBe(true);
  });

  it("blocks personal phone/email pasted into public text fields", () => {
    expect(
      checkTextModeration("Liên hệ student@vnuis.edu.vn nhé").blocked,
    ).toBe(true);
    expect(checkTextModeration("Gọi 0912-345-678 nha").blocked).toBe(true);
  });
});

describe("cursor encoding, canonical hash, and CSRF origin", () => {
  it("round-trips valid keyset cursors and rejects tampered ones", () => {
    const encoded = encodeCursor({
      ts: "2026-12-06T12:00:00.000Z",
      id: "11111111-1111-4111-8111-111111111111",
    });
    expect(decodeCursor(encoded)).toEqual({
      ts: "2026-12-06T12:00:00.000Z",
      id: "11111111-1111-4111-8111-111111111111",
    });
    expect(() => decodeCursor("bad-cursor")).toThrow();

    // Normalizes +00:00 offset while keeping microsecond precision
    expect(normalizeCursorTimestamp("2026-12-06T12:00:00.123456+00:00")).toBe(
      "2026-12-06T12:00:00.123456Z",
    );

    // Rejects PostgREST filter-injection cursor strings (commas / non-ISO formats)
    const rfcCursor = Buffer.from(
      JSON.stringify({
        ts: "Sun, 06 Dec 2026 12:00:00 GMT",
        id: "11111111-1111-4111-8111-111111111111",
      }),
      "utf8",
    ).toString("base64url");
    expect(() => decodeCursor(rfcCursor)).toThrow();
  });

  it("hashes canonical payloads identically regardless of key order", () => {
    expect(hashCanonicalPayload({ a: 1, b: "x" })).toBe(
      hashCanonicalPayload({ b: "x", a: 1 }),
    );
  });

  it("rejects cross-origin POST and allows same-origin", () => {
    expect(() =>
      assertValidOrigin(
        new Request("http://localhost:3000/api/wishes", {
          method: "POST",
          headers: { origin: "http://localhost:3000" },
        }),
      ),
    ).not.toThrow();

    expect(() =>
      assertValidOrigin(
        new Request("http://localhost:3000/api/wishes", {
          method: "POST",
          headers: { origin: "https://evil.example.com" },
        }),
      ),
    ).toThrow();

    // Rejects spoofed x-forwarded-host header
    expect(() =>
      assertValidOrigin(
        new Request("http://localhost:3000/api/wishes", {
          method: "POST",
          headers: {
            origin: "https://spoofed.example.com",
            "x-forwarded-host": "spoofed.example.com",
            "x-forwarded-proto": "https",
          },
        }),
      ),
    ).toThrow();
  });

  it("prefers trusted platform IP headers over spoofable first x-forwarded-for", () => {
    expect(
      extractClientIp(
        new Request("http://localhost:3000/api/wishes", {
          headers: {
            "x-forwarded-for": "1.2.3.4, 203.0.113.5",
            "x-vercel-forwarded-for": "198.51.100.7",
          },
        }),
      ),
    ).toBe("198.51.100.7");

    expect(
      extractClientIp(
        new Request("http://localhost:3000/api/wishes", {
          headers: {
            "x-forwarded-for": "1.2.3.4, 203.0.113.99",
          },
        }),
      ),
    ).toBe("203.0.113.99");
  });

  it("normalizes SUPABASE_URL stripping accidental /rest/v1/ suffix", () => {
    expect(
      normalizeSupabaseUrl("https://abc123.supabase.co/rest/v1/"),
    ).toBe("https://abc123.supabase.co");
    expect(normalizeSupabaseUrl("https://abc123.supabase.co/rest/v1")).toBe(
      "https://abc123.supabase.co",
    );
    expect(normalizeSupabaseUrl("https://abc123.supabase.co/")).toBe(
      "https://abc123.supabase.co",
    );
    expect(normalizeSupabaseUrl("")).toBe("");
  });
});
