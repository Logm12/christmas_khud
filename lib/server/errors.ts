import "server-only";
import { NextResponse } from "next/server";
import type { ZodError } from "zod";
import type { ApiErrorCode, ApiErrorEnvelope } from "@/shared/contracts";

export const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
  Pragma: "no-cache",
  Expires: "0",
} as const;

export class ServerApiError extends Error {
  public readonly status: number;
  public readonly code: ApiErrorCode;
  public readonly field?: string;
  public readonly extraHeaders?: Record<string, string>;

  constructor(params: {
    status: number;
    code: ApiErrorCode;
    message: string;
    field?: string;
    extraHeaders?: Record<string, string>;
  }) {
    super(params.message);
    this.name = "ServerApiError";
    this.status = params.status;
    this.code = params.code;
    this.field = params.field;
    this.extraHeaders = params.extraHeaders;
  }
}

export function jsonNoStore<T>(
  data: T,
  init?: { status?: number; headers?: Record<string, string> },
): NextResponse<T> {
  return NextResponse.json(data, {
    status: init?.status ?? 200,
    headers: {
      ...NO_STORE_HEADERS,
      ...(init?.headers ?? {}),
    },
  });
}

export function noContentNoStore(
  extraHeaders?: Record<string, string>,
): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: {
      ...NO_STORE_HEADERS,
      ...(extraHeaders ?? {}),
    },
  });
}

export function errorResponse(
  error: ServerApiError,
): NextResponse<ApiErrorEnvelope> {
  const body: ApiErrorEnvelope = {
    error: {
      code: error.code,
      message: error.message,
      ...(error.field ? { field: error.field } : {}),
    },
  };

  return jsonNoStore(body, {
    status: error.status,
    headers: error.extraHeaders,
  });
}

export function zodToApiError(err: ZodError, status = 422): ServerApiError {
  const firstIssue = err.issues[0];
  const field =
    firstIssue && firstIssue.path.length > 0
      ? firstIssue.path.join(".")
      : undefined;
  const message = firstIssue?.message || "Dữ liệu gửi lên không hợp lệ.";

  return new ServerApiError({
    status,
    code: "VALIDATION_ERROR",
    message,
    field,
  });
}

export async function parseJsonBody(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType && !contentType.toLowerCase().includes("application/json")) {
    throw new ServerApiError({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Content-Type phải là application/json.",
    });
  }

  try {
    return await request.json();
  } catch {
    throw new ServerApiError({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Payload JSON không hợp lệ.",
    });
  }
}

function isNextInternalBailout(err: unknown): boolean {
  if (typeof err !== "object" || err === null || !("digest" in err)) {
    return false;
  }
  const digest = (err as { digest?: unknown }).digest;
  if (typeof digest !== "string") return false;
  return (
    digest.startsWith("NEXT_") ||
    digest === "DYNAMIC_SERVER_USAGE" ||
    digest === "HANGING_PROMISE_REJECTION"
  );
}

export function handleRouteError(
  err: unknown,
): NextResponse<ApiErrorEnvelope> {
  if (isNextInternalBailout(err)) {
    throw err;
  }

  if (err instanceof ServerApiError) {
    return errorResponse(err);
  }

  const errorName = err instanceof Error ? err.name : "UnknownError";
  const errorCode =
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    typeof (err as { code?: unknown }).code === "string"
      ? (err as { code: string }).code
      : null;
  console.error(
    errorCode
      ? `[API_ERROR] Unhandled ${errorName} code=${errorCode}`
      : `[API_ERROR] Unhandled ${errorName}`,
  );

  return errorResponse(
    new ServerApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.",
    }),
  );
}
