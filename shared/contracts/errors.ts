import type { Locale } from "@/lib/i18n/types";

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "CONTENT_BLOCKED"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR"
  | "NETWORK_ERROR"
  | "ABORTED"
  | "INVALID_RESPONSE";

export interface ApiErrorBody {
  code: ApiErrorCode;
  message: string;
  field?: string;
}

export interface ApiErrorEnvelope {
  error: ApiErrorBody;
}

export type ValidationIssueCode =
  | "REQUIRED"
  | "TOO_LONG"
  | "INVALID_EMAIL"
  | "CONSENT_REQUIRED"
  | "INVALID_REASON"
  | "DETAILS_REQUIRED";

export interface ValidationFieldError {
  field: string;
  code: ValidationIssueCode;
  max?: number;
}

export function isApiErrorCode(value: unknown): value is ApiErrorCode {
  return (
    value === "VALIDATION_ERROR" ||
    value === "CONTENT_BLOCKED" ||
    value === "UNAUTHENTICATED" ||
    value === "FORBIDDEN" ||
    value === "NOT_FOUND" ||
    value === "CONFLICT" ||
    value === "RATE_LIMITED" ||
    value === "INTERNAL_ERROR" ||
    value === "NETWORK_ERROR" ||
    value === "ABORTED" ||
    value === "INVALID_RESPONSE"
  );
}

export function isApiErrorEnvelope(value: unknown): value is ApiErrorEnvelope {
  if (typeof value !== "object" || value === null || !("error" in value)) {
    return false;
  }
  const error = (value as { error: unknown }).error;
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const body = error as Record<string, unknown>;
  return (
    isApiErrorCode(body.code) &&
    typeof body.message === "string" &&
    (body.field === undefined || typeof body.field === "string")
  );
}

function statusToDefaultCode(status: number): ApiErrorCode {
  if (status === 400 || status === 422) return "VALIDATION_ERROR";
  if (status === 401) return "UNAUTHENTICATED";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "NOT_FOUND";
  if (status === 409) return "CONFLICT";
  if (status === 429) return "RATE_LIMITED";
  return "INTERNAL_ERROR";
}

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly field?: string;

  constructor(params: {
    code: ApiErrorCode;
    status: number;
    message: string;
    field?: string;
    cause?: unknown;
  }) {
    super(params.message, { cause: params.cause });
    this.name = "ApiError";
    this.code = params.code;
    this.status = params.status;
    this.field = params.field;
  }

  get isNetworkError(): boolean {
    return this.code === "NETWORK_ERROR" || this.status === 0;
  }

  get isAborted(): boolean {
    return this.code === "ABORTED";
  }

  static fromEnvelope(body: ApiErrorBody, status: number): ApiError {
    return new ApiError({
      code: body.code,
      status,
      message: body.message,
      field: body.field,
    });
  }

  static fromStatus(status: number, message?: string): ApiError {
    const code = statusToDefaultCode(status);
    return new ApiError({
      code,
      status,
      message: message ?? `HTTP ${status}`,
    });
  }

  static fromNetwork(cause?: unknown): ApiError {
    return new ApiError({
      code: "NETWORK_ERROR",
      status: 0,
      message: "Network request failed.",
      cause,
    });
  }

  static fromAbort(cause?: unknown): ApiError {
    return new ApiError({
      code: "ABORTED",
      status: 0,
      message: "Request was cancelled.",
      cause,
    });
  }

  static fromInvalidResponse(
    message = "Received an invalid response from the server.",
    cause?: unknown
  ): ApiError {
    return new ApiError({
      code: "INVALID_RESPONSE",
      status: 502,
      message,
      cause,
    });
  }
}

const API_ERROR_MESSAGES: Record<Locale, Record<ApiErrorCode, string>> = {
  vi: {
    VALIDATION_ERROR: "Thông tin nhập vào chưa hợp lệ. Vui lòng kiểm tra lại.",
    CONTENT_BLOCKED:
      "Nội dung chứa từ ngữ không phù hợp. Vui lòng chỉnh sửa lại lời chúc.",
    UNAUTHENTICATED: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
    FORBIDDEN: "Bạn không có quyền thực hiện thao tác này.",
    NOT_FOUND: "Không tìm thấy nội dung được yêu cầu.",
    CONFLICT: "Yêu cầu bị xung đột hoặc đã được xử lý trước đó.",
    RATE_LIMITED: "Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.",
    INTERNAL_ERROR: "Hệ thống đang gặp sự cố. Vui lòng thử lại sau.",
    NETWORK_ERROR:
      "Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng và thử lại.",
    ABORTED: "Yêu cầu đã được hủy.",
    INVALID_RESPONSE: "Dữ liệu phản hồi từ máy chủ không đúng định dạng.",
  },
  en: {
    VALIDATION_ERROR: "Some fields are invalid. Please review and try again.",
    CONTENT_BLOCKED:
      "Content contains restricted terms. Please revise your message.",
    UNAUTHENTICATED: "Your session has expired. Please sign in again.",
    FORBIDDEN: "You do not have permission to perform this action.",
    NOT_FOUND: "The requested item could not be found.",
    CONFLICT: "The request conflicts with existing state or was already processed.",
    RATE_LIMITED: "Too many requests. Please wait a moment and try again.",
    INTERNAL_ERROR: "An unexpected server error occurred. Please try again later.",
    NETWORK_ERROR:
      "Unable to reach the server. Please check your connection and try again.",
    ABORTED: "The request was cancelled.",
    INVALID_RESPONSE: "The server returned an unexpected response format.",
  },
};

export function getLocalizedApiErrorMessage(
  error: ApiError | { code: ApiErrorCode },
  locale: Locale
): string {
  return API_ERROR_MESSAGES[locale][error.code];
}

export function getLocalizedValidationMessage(
  issue: ValidationFieldError,
  locale: Locale
): string {
  if (locale === "vi") {
    switch (issue.code) {
      case "REQUIRED":
        return "Trường này không được để trống.";
      case "TOO_LONG":
        return issue.max !== undefined
          ? `Không được vượt quá ${issue.max} ký tự.`
          : "Nội dung vượt quá độ dài cho phép.";
      case "INVALID_EMAIL":
        return "Địa chỉ email không hợp lệ.";
      case "CONSENT_REQUIRED":
        return "Bạn cần đồng ý điều khoản công khai tên khi đến mốc reveal.";
      case "INVALID_REASON":
        return "Vui lòng chọn lý do báo cáo hợp lệ.";
      case "DETAILS_REQUIRED":
        return "Vui lòng nhập chi tiết lý do báo cáo.";
    }
  }

  switch (issue.code) {
    case "REQUIRED":
      return "This field is required.";
    case "TOO_LONG":
      return issue.max !== undefined
        ? `Must be ${issue.max} characters or fewer.`
        : "Exceeds maximum allowed length.";
    case "INVALID_EMAIL":
      return "Please enter a valid email address.";
    case "CONSENT_REQUIRED":
      return "You must agree to the reveal consent policy to submit.";
    case "INVALID_REASON":
      return "Please select a valid report reason.";
    case "DETAILS_REQUIRED":
      return "Please provide details for this report.";
  }
}
