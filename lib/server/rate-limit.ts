import "server-only";
import { getServerEnv } from "./env";
import { ServerApiError } from "./errors";
import { hmacSha256Hex } from "./hash";
import { getBackendStore } from "./store";

export type RateLimitScope =
  | "wish_submit_visitor"
  | "wish_submit_ip"
  | "report_submit_visitor"
  | "report_submit_ip"
  | "like_action_visitor"
  | "admin_login_ip"
  | "admin_login_identifier"
  | "admin_resend_consent_ip"
  | "admin_bulk_email_ip"
  | "consent_lookup_ip"
  | "consent_submit_ip";

export async function enforceRateLimit(params: {
  scope: RateLimitScope;
  subjectKey: string;
  maxRequests: number;
  windowSeconds: number;
}): Promise<void> {
  const { cookieSecret } = getServerEnv();
  const bucketKey = `${params.scope}:${hmacSha256Hex(cookieSecret, `${params.scope}:${params.subjectKey}`).slice(0, 48)}`;

  const store = getBackendStore();
  const result = await store.checkRateLimit({
    bucketKey,
    windowSeconds: params.windowSeconds,
    maxRequests: params.maxRequests,
  });

  if (!result.allowed) {
    throw new ServerApiError({
      status: 429,
      code: "RATE_LIMITED",
      message: "Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.",
      extraHeaders: {
        "Retry-After": String(result.retry_after_seconds),
      },
    });
  }
}
