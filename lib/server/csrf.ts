import "server-only";
import { getServerEnv } from "./env";
import { ServerApiError } from "./errors";

function extractOrigin(urlValue: string | null): string | null {
  if (!urlValue) return null;
  try {
    const parsed = new URL(urlValue);
    return parsed.origin.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

/**
 * Verifies same-origin / allowlisted Origin (or Referer fallback) on
 * state-changing HTTP methods to mitigate CSRF attacks.
 */
export function assertValidOrigin(request: Request): void {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return;
  }

  const originHeader = request.headers.get("origin");
  const refererHeader = request.headers.get("referer");
  const requestOrigin =
    extractOrigin(originHeader) ?? extractOrigin(refererHeader);

  const env = getServerEnv();
  const expectedOrigins = new Set<string>(env.allowedOrigins);

  const selfOrigin = extractOrigin(request.url);
  if (selfOrigin) {
    expectedOrigins.add(selfOrigin);
  }

  const hostHeader =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const protoHeader =
    request.headers.get("x-forwarded-proto") ??
    (env.isProduction ? "https" : "http");
  if (hostHeader) {
    expectedOrigins.add(`${protoHeader}://${hostHeader}`.replace(/\/+$/, ""));
  }

  if (!requestOrigin) {
    if (env.isProduction) {
      throw new ServerApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "Yêu cầu bị từ chối do thiếu thông tin nguồn gốc hợp lệ.",
      });
    }
    return;
  }

  if (!expectedOrigins.has(requestOrigin)) {
    throw new ServerApiError({
      status: 403,
      code: "FORBIDDEN",
      message: "Nguồn gốc yêu cầu không được phép.",
    });
  }
}
