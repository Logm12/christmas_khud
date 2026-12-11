import { ApiError } from "./errors";

/**
 * Reveal timestamp: 2026-12-24 00:00 ICT (Asia/Ho_Chi_Minh, UTC+7)
 * Equivalent UTC ISO timestamp: 2026-12-23T17:00:00Z
 */
export const REVEAL_AT_ISO = "2026-12-23T17:00:00Z";

export interface DonationConfig {
  enabled: boolean;
  qr_image_url: string | null;
  recipient_unit: string | null;
  account_holder: string | null;
  transfer_note: string | null;
  official_source_url: string | null;
}

export interface VerifiedDonationDetails {
  bank_name: string;
  account_number: string;
  official_email: string;
  official_facebook_url: string;
  verified_provenance: string;
}

export interface ChallengePublicConfig {
  enabled: boolean;
  m03_available: boolean;
  close_at: string | null;
  policy_version: string;
  retention_days: number;
  retention_approved: boolean;
}

export interface CampaignConfig {
  server_time: string;
  reveal_at: string;
  revealed: boolean;
  donation: DonationConfig;
  donation_details?: VerifiedDonationDetails;
  challenge?: ChallengePublicConfig;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIsoDateString(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

export function parseCampaignConfig(raw: unknown): CampaignConfig {
  if (!isRecord(raw)) {
    throw ApiError.fromInvalidResponse("CampaignConfig must be an object.");
  }

  if (
    !isIsoDateString(raw.server_time) ||
    !isIsoDateString(raw.reveal_at) ||
    typeof raw.revealed !== "boolean" ||
    !isRecord(raw.donation)
  ) {
    throw ApiError.fromInvalidResponse("Invalid CampaignConfig shape.");
  }

  const d = raw.donation;
  if (
    typeof d.enabled !== "boolean" ||
    !isNullableString(d.qr_image_url) ||
    !isNullableString(d.recipient_unit) ||
    !isNullableString(d.account_holder) ||
    !isNullableString(d.transfer_note) ||
    !isNullableString(d.official_source_url)
  ) {
    throw ApiError.fromInvalidResponse("Invalid DonationConfig shape.");
  }

  const result: CampaignConfig = {
    server_time: raw.server_time,
    reveal_at: raw.reveal_at,
    revealed: raw.revealed,
    donation: {
      enabled: d.enabled,
      qr_image_url: d.qr_image_url,
      recipient_unit: d.recipient_unit,
      account_holder: d.account_holder,
      transfer_note: d.transfer_note,
      official_source_url: d.official_source_url,
    },
  };

  if (isRecord(raw.donation_details)) {
    result.donation_details = {
      bank_name: String(raw.donation_details.bank_name ?? ""),
      account_number: String(raw.donation_details.account_number ?? ""),
      official_email: String(raw.donation_details.official_email ?? ""),
      official_facebook_url: String(
        raw.donation_details.official_facebook_url ?? "",
      ),
      verified_provenance: String(
        raw.donation_details.verified_provenance ?? "",
      ),
    };
  }

  if (isRecord(raw.challenge)) {
    result.challenge = {
      enabled: Boolean(raw.challenge.enabled),
      m03_available: Boolean(raw.challenge.m03_available),
      close_at:
        typeof raw.challenge.close_at === "string"
          ? raw.challenge.close_at
          : null,
      policy_version: String(raw.challenge.policy_version ?? "2026.1"),
      retention_days:
        typeof raw.challenge.retention_days === "number"
          ? raw.challenge.retention_days
          : 90,
      retention_approved: Boolean(raw.challenge.retention_approved),
    };
  }

  return result;
}
