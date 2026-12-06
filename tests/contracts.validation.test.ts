import { describe, expect, it } from "vitest";
import {
  ApiError,
  REPORT_REASONS,
  countUnicodeChars,
  getLocalizedApiErrorMessage,
  getLocalizedValidationMessage,
  validateCreateReportInput,
  validateCreateWishInput,
  type ApiErrorCode,
  type CreateWishRequest,
} from "@/shared/contracts";

function makeValidWishInput(
  overrides: Partial<CreateWishRequest> = {}
): CreateWishRequest {
  return {
    title: "Chúc Giáng sinh ấm áp",
    message: "Mong cậu có thật nhiều niềm vui trong mùa lễ hội năm nay.",
    sender_nickname: "Nắng Sớm",
    sender_real_name: "Nguyễn Minh Khôi",
    recipient_nickname: "Mây Mùa Đông",
    recipient_real_name: "Trần Thảo Vy",
    recipient_email: "thaovy.personal@example.test",
    sender_consent_reveal: true,
    ...overrides,
  };
}

describe("wish validation", () => {
  it("accepts a valid wish with trimmed Unicode fields and optional personal email", () => {
    const result = validateCreateWishInput(
      makeValidWishInput({
        title: "  Chúc mừng Giáng sinh  ",
        recipient_email: "  personal.user@mail.example.test  ",
      })
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.title).toBe("Chúc mừng Giáng sinh");
      expect(result.data.recipient_email).toBe("personal.user@mail.example.test");
    }
  });

  it("accepts null or blank optional recipient_email", () => {
    const resNull = validateCreateWishInput(
      makeValidWishInput({ recipient_email: null })
    );
    const resBlank = validateCreateWishInput(
      makeValidWishInput({ recipient_email: "   " })
    );
    expect(resNull.ok).toBe(true);
    expect(resBlank.ok).toBe(true);
    if (resBlank.ok) {
      expect(resBlank.data.recipient_email).toBeNull();
    }
  });

  it("rejects whitespace-only required fields including real names and nicknames", () => {
    const result = validateCreateWishInput(
      makeValidWishInput({
        title: "   ",
        message: "\n\t ",
        sender_nickname: " ",
        sender_real_name: " ",
        recipient_nickname: " ",
        recipient_real_name: " ",
      })
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const fields = result.errors.map((e) => e.field);
      expect(fields).toEqual([
        "title",
        "message",
        "sender_nickname",
        "sender_real_name",
        "recipient_nickname",
        "recipient_real_name",
      ]);
      expect(result.errors.every((e) => e.code === "REQUIRED")).toBe(true);
    }
  });

  it("enforces title 1-100 and message 1-300 using Unicode code-point counting", () => {
    const title100 = "đ".repeat(100);
    const title101 = "đ".repeat(101);
    const message300 = "🌟".repeat(300);
    const message301 = "🌟".repeat(301);

    expect(countUnicodeChars(message300)).toBe(300);
    expect(
      validateCreateWishInput(
        makeValidWishInput({ title: title100, message: message300 })
      ).ok
    ).toBe(true);

    const failResult = validateCreateWishInput(
      makeValidWishInput({ title: title101, message: message301 })
    );
    expect(failResult.ok).toBe(false);
    if (!failResult.ok) {
      expect(failResult.errors).toEqual([
        { field: "title", code: "TOO_LONG", max: 100 },
        { field: "message", code: "TOO_LONG", max: 300 },
      ]);
    }
  });

  it("rejects invalid recipient_email and missing sender consent", () => {
    const result = validateCreateWishInput(
      makeValidWishInput({
        recipient_email: "not-an-email",
        sender_consent_reveal: false,
      })
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toEqual([
        { field: "recipient_email", code: "INVALID_EMAIL" },
        { field: "sender_consent_reveal", code: "CONSENT_REQUIRED" },
      ]);
    }
  });
});

describe("report validation", () => {
  it("accepts all 5 report reasons and requires details when reason is other", () => {
    for (const reason of REPORT_REASONS) {
      if (reason === "other") continue;
      expect(validateCreateReportInput({ reason }).ok).toBe(true);
    }

    const missingOtherDetails = validateCreateReportInput({
      reason: "other",
      details: "   ",
    });
    expect(missingOtherDetails.ok).toBe(false);
    if (!missingOtherDetails.ok) {
      expect(missingOtherDetails.errors).toEqual([
        { field: "details", code: "DETAILS_REQUIRED" },
      ]);
    }

    const validOther = validateCreateReportInput({
      reason: "other",
      details: "Nội dung trùng lặp nhiều lần.",
    });
    expect(validOther.ok).toBe(true);
  });

  it("rejects report details exceeding 300 Unicode characters", () => {
    const result = validateCreateReportInput({
      reason: "spam",
      details: "a".repeat(301),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toEqual([
        { field: "details", code: "TOO_LONG", max: 300 },
      ]);
    }
  });
});

describe("bilingual error localization", () => {
  it("provides Vietnamese and English messages for all ApiErrorCode values", () => {
    const codes: ApiErrorCode[] = [
      "VALIDATION_ERROR",
      "CONTENT_BLOCKED",
      "UNAUTHENTICATED",
      "FORBIDDEN",
      "NOT_FOUND",
      "CONFLICT",
      "RATE_LIMITED",
      "INTERNAL_ERROR",
      "NETWORK_ERROR",
      "ABORTED",
      "INVALID_RESPONSE",
    ];

    for (const code of codes) {
      const viMsg = getLocalizedApiErrorMessage({ code }, "vi");
      const enMsg = getLocalizedApiErrorMessage({ code }, "en");
      expect(viMsg.length).toBeGreaterThan(0);
      expect(enMsg.length).toBeGreaterThan(0);
      expect(viMsg).not.toBe(enMsg);
    }

    const err = ApiError.fromStatus(429);
    expect(err.code).toBe("RATE_LIMITED");
    expect(getLocalizedApiErrorMessage(err, "vi")).toContain("nhanh");
    expect(getLocalizedApiErrorMessage(err, "en")).toContain("Too many");
  });

  it("localizes validation issues in Vietnamese and English", () => {
    const issue = { field: "title", code: "TOO_LONG" as const, max: 100 };
    expect(getLocalizedValidationMessage(issue, "vi")).toContain("100");
    expect(getLocalizedValidationMessage(issue, "en")).toContain("100");
  });
});
