import { describe, expect, it } from "vitest";
import {
  CHALLENGE_LIMITS,
  canTransitionSubmissionStatus,
  computeChallengeProgress,
  isValidMissionSet,
  isValidMssvFormat,
  isValidShortAnswer,
  normalizeMssv,
  parseCampaignConfig,
} from "@/shared/contracts";

describe("TIP-WL-002: Challenge Contracts & Domain Rules", () => {
  it("normalizes MSSV while preserving leading zeros", () => {
    expect(normalizeMssv("  00210456  ")).toBe("00210456");
    expect(normalizeMssv("is 2201 009")).toBe("IS2201009");
    expect(isValidMssvFormat("00210456")).toBe(true);
    expect(isValidMssvFormat("12")).toBe(false);
    expect(isValidMssvFormat("invalid mssv!")).toBe(false);
  });

  it("enforces exact mission set: M01 + M02 + exactly one of M03/M04", () => {
    expect(isValidMissionSet(["M01", "M02", "M03"], "M03")).toBe(true);
    expect(isValidMissionSet(["M01", "M02", "M04"], "M04")).toBe(true);
    expect(isValidMissionSet(["M01", "M02"], "M03")).toBe(false);
    expect(isValidMissionSet(["M01", "M02", "M03", "M04"], "M03")).toBe(false);
    expect(isValidMissionSet(["M01", "M02", "M04"], "M03")).toBe(false);
  });

  it("computes /3 progress accurately without counting unselected elective", () => {
    const p1 = computeChallengeProgress({
      selected_elective: "M04",
      completions: {
        M01: {
          mission: "M01",
          action_ref: "wish-1",
          proof_strength: "server_receipt",
          short_answer: null,
          completed_at: "2026-12-11T00:00:00.000Z",
        },
        M03: {
          mission: "M03",
          action_ref: "tree-1",
          proof_strength: "manual_screenshot",
          short_answer: null,
          completed_at: "2026-12-11T00:00:00.000Z",
        },
      },
    });
    expect(p1.completedCount).toBe(1);
    expect(p1.totalRequired).toBe(CHALLENGE_LIMITS.requiredProofCount);
    expect(p1.readyForEvidence).toBe(false);
  });

  it("validates short answer Unicode length (10-300 chars)", () => {
    expect(isValidShortAnswer("   Ngắn   ")).toBe(false);
    expect(isValidShortAnswer("Tôi sẽ gửi lời chúc và chia sẻ áo ấm.")).toBe(true);
    expect(isValidShortAnswer("a".repeat(301))).toBe(false);
  });

  it("enforces submission workflow state transitions", () => {
    expect(canTransitionSubmissionStatus("DRAFT", "SUBMITTED")).toBe(true);
    expect(canTransitionSubmissionStatus("SUBMITTED", "APPROVED")).toBe(true);
    expect(canTransitionSubmissionStatus("SUBMITTED", "NEEDS_REVISION")).toBe(true);
    expect(canTransitionSubmissionStatus("NEEDS_REVISION", "SUBMITTED")).toBe(true);
    expect(canTransitionSubmissionStatus("APPROVED", "REJECTED")).toBe(false);
    expect(canTransitionSubmissionStatus("APPROVED", "SUBMITTED")).toBe(false);
  });

  it("parses extended CampaignConfig with optional donation_details and challenge", () => {
    const parsed = parseCampaignConfig({
      server_time: "2026-12-11T00:00:00.000Z",
      reveal_at: "2026-12-23T17:00:00.000Z",
      revealed: false,
      donation: {
        enabled: true,
        qr_image_url: "/assets/campaign/warm-winter-qr.png",
        recipient_unit: "Đoàn Thanh niên Trường Quốc tế — ĐHQGHN",
        account_holder: "DOAN THANH NIEN TRUONG QUOC TE DHQGHN",
        transfer_note: "UHMDA2026 - Họ và tên - Mã sinh viên (nếu có) - Chi đoàn (nếu có)",
        official_source_url: "https://youth.isvnu.vn",
      },
      donation_details: {
        bank_name: "BIDV",
        account_number: "2601686383",
        official_email: "dtn.bantn@vnuis.edu.vn",
        official_facebook_url: "https://fb.com/Youth.vnuis",
        verified_provenance: "VNU-IS Youth Union Official Poster",
      },
      challenge: {
        enabled: true,
        m03_available: true,
        close_at: null,
        policy_version: "2026.1",
        retention_days: 90,
        retention_approved: false,
      },
    });
    expect(parsed.donation_details?.bank_name).toBe("BIDV");
    expect(parsed.challenge?.enabled).toBe(true);
  });
});
