import "server-only";
import { z } from "zod";
import {
  countUnicodeChars,
  REPORT_LIMITS,
  REPORT_REASONS,
  WISH_LIMITS,
} from "@/shared/contracts";

const INVISIBLE_CHARS_REGEX = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g;
const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeTextInput(value: string): string {
  return value.normalize("NFC").trim();
}

export function isBlankText(value: string): boolean {
  return value.replace(INVISIBLE_CHARS_REGEX, "").trim().length === 0;
}

function requiredUnicodeString(fieldLabel: string, max: number) {
  return z
    .string({ error: `${fieldLabel} là bắt buộc.` })
    .transform((val) => normalizeTextInput(val))
    .refine((val) => !isBlankText(val), {
      message: `${fieldLabel} không được để trống.`,
    })
    .refine((val) => countUnicodeChars(val) <= max, {
      message: `${fieldLabel} tối đa ${max} ký tự.`,
    });
}

function optionalUnicodeString(fieldLabel: string, max: number) {
  return z
    .string()
    .nullable()
    .optional()
    .transform((val) => {
      if (val === undefined || val === null) return null;
      const normalized = normalizeTextInput(val);
      return isBlankText(normalized) ? null : normalized;
    })
    .refine((val) => val === null || countUnicodeChars(val) <= max, {
      message: `${fieldLabel} tối đa ${max} ký tự.`,
    });
}

/**
 * Strict POST /api/wishes body schema aligned 100% with FE/Lead `CreateWishRequest`.
 * `.strict()` blocks mass-assignment attempts (e.g. injecting status/role/recipient_consent_status).
 */
export const createWishBodySchema = z
  .object({
    title: requiredUnicodeString("Tiêu đề", WISH_LIMITS.titleMax),
    message: requiredUnicodeString("Lời chúc", WISH_LIMITS.messageMax),
    sender_nickname: requiredUnicodeString(
      "Biệt danh người gửi",
      WISH_LIMITS.nicknameMax,
    ),
    sender_real_name: requiredUnicodeString(
      "Tên thật người gửi",
      WISH_LIMITS.realNameMax,
    ),
    recipient_nickname: requiredUnicodeString(
      "Biệt danh người nhận",
      WISH_LIMITS.nicknameMax,
    ),
    recipient_real_name: requiredUnicodeString(
      "Tên thật người nhận",
      WISH_LIMITS.realNameMax,
    ),
    recipient_email: z
      .string()
      .nullable()
      .optional()
      .transform((val) => {
        if (val === undefined || val === null) return null;
        const trimmed = normalizeTextInput(val);
        return trimmed.length === 0 ? null : trimmed;
      })
      .refine(
        (val) => val === null || countUnicodeChars(val) <= WISH_LIMITS.emailMax,
        { message: `Email người nhận tối đa ${WISH_LIMITS.emailMax} ký tự.` },
      )
      .refine((val) => val === null || SIMPLE_EMAIL_REGEX.test(val), {
        message: "Địa chỉ email người nhận không hợp lệ.",
      }),
    sender_consent_reveal: z.literal(true, {
      error: "Bạn cần đồng ý điều khoản công khai tên khi đến mốc reveal.",
    }),
  })
  .strict();

export type ParsedCreateWishBody = z.output<typeof createWishBodySchema>;

/** POST /api/wishes/[id]/reports body schema */
export const createReportBodySchema = z
  .object({
    reason: z.enum(REPORT_REASONS, {
      error: "Lý do báo cáo không hợp lệ.",
    }),
    details: optionalUnicodeString(
      "Chi tiết báo cáo",
      REPORT_LIMITS.detailsMax,
    ),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.reason === "other" && (!data.details || isBlankText(data.details))) {
      ctx.addIssue({
        code: "custom",
        path: ["details"],
        message: "Vui lòng nhập chi tiết khi chọn lý do Khác.",
      });
    }
  });

/** POST /api/admin/login body schema (supports short username OR email) */
export const adminLoginBodySchema = z
  .object({
    username: requiredUnicodeString("Tên đăng nhập", 254),
    password: z
      .string({ error: "Mật khẩu là bắt buộc." })
      .min(1, "Mật khẩu không được để trống.")
      .max(256, "Mật khẩu không hợp lệ."),
  })
  .strict();

/** PATCH /api/admin/wishes/[id] body schema */
export const adminWishModerationBodySchema = z
  .object({
    action: z.enum(["approve", "reject", "hide", "delete"], {
      error: "Hành động kiểm duyệt không hợp lệ.",
    }),
  })
  .strict();

/** PATCH /api/admin/wishes body schema (bulk moderation of pending wishes) */
export const adminBulkWishModerationBodySchema = z
  .object({
    action: z.enum(["approve", "reject"], {
      error: "Hành động kiểm duyệt hàng loạt không hợp lệ.",
    }),
  })
  .strict();

/** POST /api/admin/wishes/emails body schema (bulk recipient email dispatch) */
export const adminBulkEmailBodySchema = z
  .object({
    kind: z.enum(["resend_consent", "reveal_notification"], {
      error: "Loại email gửi hàng loạt không hợp lệ.",
    }),
  })
  .strict();

/** PATCH /api/admin/reports/[wishId] body schema */
export const adminReportModerationBodySchema = z
  .object({
    action: z.enum(["retain", "hide", "delete"], {
      error: "Hành động xử lý báo cáo không hợp lệ.",
    }),
  })
  .strict();

export const uuidParamSchema = z
  .string()
  .uuid("ID không đúng định dạng UUID.");

export const idempotencyKeyHeaderSchema = z
  .string({ error: "Thiếu header Idempotency-Key." })
  .trim()
  .min(8, "Idempotency-Key phải có ít nhất 8 ký tự.")
  .max(128, "Idempotency-Key tối đa 128 ký tự.")
  .regex(
    /^[A-Za-z0-9._:-]+$/,
    "Idempotency-Key chỉ được chứa chữ, số và các ký tự . _ : -",
  );

export const paginationQuerySchema = z.object({
  cursor: z.string().trim().min(1).max(512).optional(),
  limit: z.coerce
    .number()
    .int("limit phải là số nguyên.")
    .min(1, "limit tối thiểu là 1.")
    .max(
      WISH_LIMITS.maxPageLimit,
      `limit tối đa là ${WISH_LIMITS.maxPageLimit}.`,
    )
    .default(WISH_LIMITS.defaultPageLimit),
});

export const adminWishesQuerySchema = paginationQuerySchema.extend({
  status: z
    .enum(["pending", "approved", "hidden", "rejected"], {
      error: "status phải là pending, approved, hidden hoặc rejected.",
    })
    .default("pending"),
});

export const consentTokenSchema = z
  .string({ error: "Thiếu mã xác nhận." })
  .trim()
  .regex(/^[a-f0-9]{64}$/i, "Liên kết xác nhận không hợp lệ hoặc đã hỏng.");

export const consentSubmitBodySchema = z
  .object({
    token: consentTokenSchema,
    decision: z.enum(["verify", "decline"], {
      error: "Lựa chọn xác nhận không hợp lệ.",
    }),
  })
  .strict();
