import "server-only";
import { REVEAL_AT_ISO, type DonationConfig } from "@/shared/contracts";

export interface CampaignEnv {
  revealAtIso: string;
  revealRecipientEnabled: boolean;
  donation: DonationConfig;
}

export interface ServerEnv {
  nodeEnv: string;
  isProduction: boolean;
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceRoleKey: string;
  cookieSecret: string;
  adminSessionSecret: string;
  allowedOrigins: string[];
  appBaseUrl: string;
  resendApiKey: string | null;
  emailFrom: string | null;
  revealAtIso: string;
  revealRecipientEnabled: boolean;
  donation: DonationConfig;
  rateLimits: {
    wishesMax: number;
    wishesWindowSec: number;
    reportsMax: number;
    reportsWindowSec: number;
    likesMax: number;
    likesWindowSec: number;
    loginMax: number;
    loginWindowSec: number;
    consentMax: number;
    consentWindowSec: number;
  };
}

function parseBool(value: string | undefined, defaultValue: boolean): boolean {
  if (value === undefined || value.trim() === "") return defaultValue;
  const normalized = value.trim().toLowerCase();
  if (normalized === "true" || normalized === "1") return true;
  if (normalized === "false" || normalized === "0") return false;
  return defaultValue;
}

function parsePositiveInt(
  value: string | undefined,
  defaultValue: number,
): number {
  if (!value) return defaultValue;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : defaultValue;
}

function normalizeOptionalEnv(value: string | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function requireSecret(
  name: string,
  value: string | undefined,
  devFallback: string,
  isProduction: boolean,
): string {
  const trimmed = value?.trim();
  if (trimmed && trimmed.length >= 16) {
    return trimmed;
  }
  if (isProduction) {
    throw new Error(
      `Missing or weak required secret environment variable: ${name}`,
    );
  }
  return devFallback;
}

export function normalizeSupabaseUrl(value: string | undefined): string {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    // Strip accidental "/rest/v1" suffix copied from Supabase Data API settings
    return parsed.origin;
  } catch {
    return trimmed.replace(/\/rest\/v1\/?$/i, "").replace(/\/+$/, "");
  }
}

export function getCampaignEnv(): CampaignEnv {
  const revealAtRaw = process.env.REVEAL_AT_ISO?.trim() || REVEAL_AT_ISO;
  const parsedRevealMs = Date.parse(revealAtRaw);
  const revealAtIso = Number.isNaN(parsedRevealMs)
    ? REVEAL_AT_ISO
    : new Date(parsedRevealMs).toISOString();

  const donationEnabled = parseBool(process.env.DONATION_ENABLED, false);

  return {
    revealAtIso,
    revealRecipientEnabled: parseBool(
      process.env.REVEAL_RECIPIENT_ENABLED,
      true,
    ),
    donation: {
      enabled: donationEnabled,
      qr_image_url: donationEnabled
        ? normalizeOptionalEnv(process.env.DONATION_QR_IMAGE_URL)
        : null,
      recipient_unit: donationEnabled
        ? normalizeOptionalEnv(process.env.DONATION_RECIPIENT_UNIT)
        : null,
      account_holder: donationEnabled
        ? normalizeOptionalEnv(process.env.DONATION_ACCOUNT_HOLDER)
        : null,
      transfer_note: donationEnabled
        ? normalizeOptionalEnv(process.env.DONATION_TRANSFER_NOTE)
        : null,
      official_source_url: donationEnabled
        ? normalizeOptionalEnv(process.env.DONATION_OFFICIAL_SOURCE_URL)
        : null,
    },
  };
}

export function getServerEnv(): ServerEnv {
  const nodeEnv = process.env.NODE_ENV ?? "development";
  const isProduction = nodeEnv === "production";
  const campaign = getCampaignEnv();

  const allowedOriginsRaw = process.env.APP_ALLOWED_ORIGINS ?? "";
  const allowedOrigins = allowedOriginsRaw
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);

  const explicitBaseUrl = normalizeOptionalEnv(process.env.APP_BASE_URL);
  const appBaseUrl = (
    explicitBaseUrl ??
    allowedOrigins[0] ??
    "http://localhost:3000"
  ).replace(/\/+$/, "");

  return {
    nodeEnv,
    isProduction,
    supabaseUrl: normalizeSupabaseUrl(process.env.SUPABASE_URL),
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY?.trim() ?? "",
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "",
    cookieSecret: requireSecret(
      "COOKIE_SECRET",
      process.env.COOKIE_SECRET,
      "dev-only-cookie-secret-do-not-use-in-prod-000001",
      isProduction,
    ),
    adminSessionSecret: requireSecret(
      "ADMIN_SESSION_SECRET",
      process.env.ADMIN_SESSION_SECRET,
      "dev-only-admin-secret-do-not-use-in-prod-000002",
      isProduction,
    ),
    allowedOrigins,
    appBaseUrl,
    resendApiKey: normalizeOptionalEnv(process.env.RESEND_API_KEY),
    emailFrom: normalizeOptionalEnv(process.env.EMAIL_FROM),
    revealAtIso: campaign.revealAtIso,
    revealRecipientEnabled: campaign.revealRecipientEnabled,
    donation: campaign.donation,
    rateLimits: {
      wishesMax: parsePositiveInt(process.env.RATE_LIMIT_WISHES_MAX, 3),
      wishesWindowSec: parsePositiveInt(
        process.env.RATE_LIMIT_WISHES_WINDOW_SEC,
        300,
      ),
      reportsMax: parsePositiveInt(process.env.RATE_LIMIT_REPORTS_MAX, 5),
      reportsWindowSec: parsePositiveInt(
        process.env.RATE_LIMIT_REPORTS_WINDOW_SEC,
        600,
      ),
      likesMax: parsePositiveInt(process.env.RATE_LIMIT_LIKES_MAX, 30),
      likesWindowSec: parsePositiveInt(
        process.env.RATE_LIMIT_LIKES_WINDOW_SEC,
        60,
      ),
      loginMax: parsePositiveInt(process.env.RATE_LIMIT_LOGIN_MAX, 5),
      loginWindowSec: parsePositiveInt(
        process.env.RATE_LIMIT_LOGIN_WINDOW_SEC,
        900,
      ),
      consentMax: parsePositiveInt(process.env.RATE_LIMIT_CONSENT_MAX, 15),
      consentWindowSec: parsePositiveInt(
        process.env.RATE_LIMIT_CONSENT_WINDOW_SEC,
        300,
      ),
    },
  };
}
