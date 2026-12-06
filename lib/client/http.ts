import {
  ApiError,
  isApiErrorEnvelope,
  toIdempotencyKey,
  type IdempotencyKey,
} from "@/shared/contracts";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface RequestOptions {
  signal?: AbortSignal;
  idempotencyKey?: IdempotencyKey | string;
  headers?: Record<string, string>;
}

export interface ApiTransport {
  request<T>(
    method: HttpMethod,
    path: string,
    body?: unknown,
    options?: RequestOptions
  ): Promise<T>;
}

export function createIdempotencyKey(): IdempotencyKey {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return toIdempotencyKey(globalThis.crypto.randomUUID());
  }
  const fallback = `${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 12)}`;
  return toIdempotencyKey(fallback);
}

function isAbortError(error: unknown): boolean {
  if (error instanceof DOMException && error.name === "AbortError") {
    return true;
  }
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name: unknown }).name === "AbortError"
  );
}

export interface FetchTransportOptions {
  basePath?: string;
  fetchImpl?: typeof fetch;
}

export function createFetchTransport(
  options: FetchTransportOptions = {}
): ApiTransport {
  const basePath = (options.basePath ?? "/api").replace(/\/+$/, "");
  const fetchFn = options.fetchImpl ?? globalThis.fetch;

  return {
    async request<T>(
      method: HttpMethod,
      path: string,
      body?: unknown,
      reqOptions: RequestOptions = {}
    ): Promise<T> {
      if (reqOptions.signal?.aborted) {
        throw ApiError.fromAbort(reqOptions.signal.reason);
      }

      const normalizedPath = path.startsWith("/") ? path : `/${path}`;
      const url = `${basePath}${normalizedPath}`;

      const headers: Record<string, string> = {
        Accept: "application/json",
        ...reqOptions.headers,
      };

      if (body !== undefined) {
        headers["Content-Type"] = "application/json";
      }

      if (reqOptions.idempotencyKey) {
        headers["Idempotency-Key"] = reqOptions.idempotencyKey;
      }

      let response: Response;
      try {
        response = await fetchFn(url, {
          method,
          headers,
          body: body !== undefined ? JSON.stringify(body) : undefined,
          signal: reqOptions.signal,
          cache: "no-store",
          credentials: "same-origin",
        });
      } catch (err) {
        if (isAbortError(err) || reqOptions.signal?.aborted) {
          throw ApiError.fromAbort(err);
        }
        throw ApiError.fromNetwork(err);
      }

      if (response.status === 204) {
        return undefined as T;
      }

      const contentType = response.headers.get("content-type") ?? "";
      let parsedBody: unknown = null;

      if (contentType.includes("application/json")) {
        try {
          parsedBody = await response.json();
        } catch (err) {
          throw ApiError.fromInvalidResponse("Malformed JSON response.", err);
        }
      } else {
        const text = await response.text();
        if (text.length > 0) {
          try {
            parsedBody = JSON.parse(text);
          } catch {
            if (!response.ok) {
              throw ApiError.fromStatus(response.status, text);
            }
            throw ApiError.fromInvalidResponse(
              "Expected JSON response from server."
            );
          }
        }
      }

      if (!response.ok) {
        if (isApiErrorEnvelope(parsedBody)) {
          throw ApiError.fromEnvelope(parsedBody.error, response.status);
        }
        throw ApiError.fromStatus(response.status);
      }

      if (isApiErrorEnvelope(parsedBody)) {
        throw ApiError.fromEnvelope(parsedBody.error, response.status);
      }

      return parsedBody as T;
    },
  };
}
