import {
  ApiError,
  REVEAL_AT_ISO,
  WISH_LIMITS,
  toReportId,
  toWishId,
  validateCreateReportInput,
  validateCreateWishInput,
  type AdminLoginRequest,
  type AdminReportGroup,
  type AdminReportItem,
  type AdminReportModerationRequest,
  type AdminReportModerationResponse,
  type AdminResendConsentResponse,
  type AdminSessionResponse,
  type AdminWishBulkModerationRequest,
  type AdminWishBulkModerationResponse,
  type AdminWishItem,
  type AdminWishModerationRequest,
  type AdminWishModerationResponse,
  type CampaignConfig,
  type CreateReportRequest,
  type CreateReportResponse,
  type CreateWishRequest,
  type CreateWishResponse,
  type LikeWishResponse,
  type PublicWishItem,
  type RecipientConsentLookupResponse,
  type RecipientConsentLookupStatus,
  type RecipientConsentStatus,
  type RecipientConsentSubmitRequest,
  type RecipientConsentSubmitResponse,
  type ReportStatus,
  type WishId,
  type WishStatus,
} from "@/shared/contracts";
import type { ApiTransport, HttpMethod, RequestOptions } from "./http";

export interface MockAdapterOptions {
  now?: () => Date;
  revealAt?: string;
  nodeEnv?: string;
  blockedKeywords?: string[];
  donationEnabled?: boolean;
}

interface StoredWish {
  id: WishId;
  title: string;
  message: string;
  sender_nickname: string;
  sender_real_name: string;
  recipient_nickname: string;
  recipient_real_name: string;
  recipient_email: string | null;
  sender_consent_reveal: boolean;
  recipient_consent_status: RecipientConsentStatus;
  status: WishStatus;
  like_count: number;
  liked: boolean;
  created_at: string;
  published_at: string | null;
}

interface StoredReport {
  id: ReturnType<typeof toReportId>;
  wish_id: WishId;
  reason: CreateReportRequest["reason"];
  details: string | null;
  status: ReportStatus;
  created_at: string;
  resolved_at: string | null;
}

interface IdempotencyRecord {
  payloadHash: string;
  response: unknown;
}

export function assertMockAllowed(nodeEnv?: string): void {
  const env = nodeEnv ?? process.env.NODE_ENV;
  if (env === "production") {
    throw new Error("Mock API adapter is disabled in production.");
  }
}

const DEFAULT_BLOCKED_KEYWORDS = ["forbidden_term", "badword_test"];

function stableSerialize(value: unknown): string {
  return JSON.stringify(value);
}

function createInitialWishes(): StoredWish[] {
  return [
    {
      id: toWishId("11111111-1111-4111-8111-111111111101"),
      title: "Gửi Mây Mùa Đông trước kỳ thi cuối kỳ",
      message:
        "Chúc cậu giữ vững phong độ trong tuần ôn thi và luôn mỉm cười dưới ánh đèn Giáng sinh.",
      sender_nickname: "Nắng Sớm",
      sender_real_name: "Nguyễn Minh Khôi",
      recipient_nickname: "Mây Mùa Đông",
      recipient_real_name: "Trần Thảo Vy",
      recipient_email: "thaovy.fictional@example.test",
      sender_consent_reveal: true,
      recipient_consent_status: "verified",
      status: "approved",
      like_count: 14,
      liked: false,
      created_at: "2026-12-05T08:00:00Z",
      published_at: "2026-12-05T08:30:00Z",
    },
    {
      id: toWishId("11111111-1111-4111-8111-111111111102"),
      title: "Cảm ơn người bạn cùng bàn câu lạc bộ",
      message:
        "Cảm ơn cậu vì những buổi tối ở lại chuẩn bị sự kiện cùng cả nhóm suốt tháng qua.",
      sender_nickname: "Đèn Lồng",
      sender_real_name: "Phạm Gia Huy",
      recipient_nickname: "Sao Đêm",
      recipient_real_name: "Lê Bảo Ngọc",
      recipient_email: "baongoc.fictional@example.test",
      sender_consent_reveal: true,
      recipient_consent_status: "pending",
      status: "approved",
      like_count: 9,
      liked: true,
      created_at: "2026-12-05T09:00:00Z",
      published_at: "2026-12-05T09:15:00Z",
    },
    {
      id: toWishId("11111111-1111-4111-8111-111111111103"),
      title: "Chúc mừng Giáng sinh an lành tới K19",
      message:
        "Mong tất cả chúng ta đều có một mùa đông ấm áp và nhiều kỷ niệm đáng nhớ tại giảng đường.",
      sender_nickname: "Gió Bắc",
      sender_real_name: "Hoàng Đức Minh",
      recipient_nickname: "Tuyết Trắng",
      recipient_real_name: "Vũ Lan Anh",
      recipient_email: null,
      sender_consent_reveal: true,
      recipient_consent_status: "declined",
      status: "approved",
      like_count: 5,
      liked: false,
      created_at: "2026-12-05T10:00:00Z",
      published_at: "2026-12-05T10:15:00Z",
    },
    {
      id: toWishId("11111111-1111-4111-8111-111111111104"),
      title: "Lời chúc đang chờ duyệt",
      message:
        "Chúc cậu luôn bình an và sớm hoàn thành đồ án cuối năm thật tốt.",
      sender_nickname: "Trà Gừng",
      sender_real_name: "Đỗ Hải Đăng",
      recipient_nickname: "Khăn Len",
      recipient_real_name: "Bùi Khánh Linh",
      recipient_email: "khanhlinh.fictional@example.test",
      sender_consent_reveal: true,
      recipient_consent_status: "not_requested",
      status: "pending",
      like_count: 0,
      liked: false,
      created_at: "2026-12-06T02:00:00Z",
      published_at: null,
    },
  ];
}

export function createMockApiTransport(
  options: MockAdapterOptions = {}
): ApiTransport {
  assertMockAllowed(options.nodeEnv);

  const getNow = options.now ?? (() => new Date("2026-12-06T12:00:00Z"));
  const revealAt = options.revealAt ?? REVEAL_AT_ISO;
  const blockedKeywords = (
    options.blockedKeywords ?? DEFAULT_BLOCKED_KEYWORDS
  ).map((k) => k.toLowerCase());

  const wishes: StoredWish[] = createInitialWishes();
  const reports: StoredReport[] = [];
  const wishIdempotency = new Map<string, IdempotencyRecord>();
  const reportIdempotency = new Map<string, IdempotencyRecord>();
  let adminAuthenticated = false;
  let adminUsername: string | undefined;
  let mockPendingConsentStatus: RecipientConsentLookupStatus = "pending";
  let mockPendingTokenUsed = false;
  let sequence = 100;

  function isRevealed(): boolean {
    return getNow().getTime() >= Date.parse(revealAt);
  }

  function toPublicWish(wish: StoredWish): PublicWishItem {
    const revealed = isRevealed();
    return {
      id: wish.id,
      title: wish.title,
      message: wish.message,
      sender_nickname: wish.sender_nickname,
      recipient_nickname: wish.recipient_nickname,
      sender_real_name:
        revealed && wish.sender_consent_reveal ? wish.sender_real_name : null,
      recipient_real_name:
        revealed && wish.recipient_consent_status === "verified"
          ? wish.recipient_real_name
          : null,
      like_count: wish.like_count,
      liked: wish.liked,
      published_at: wish.published_at ?? wish.created_at,
      revealed,
    };
  }

  function toAdminWish(wish: StoredWish): AdminWishItem {
    const openCount = reports.filter(
      (r) => r.wish_id === wish.id && r.status === "open"
    ).length;
    return {
      id: wish.id,
      title: wish.title,
      message: wish.message,
      sender_nickname: wish.sender_nickname,
      sender_real_name: wish.sender_real_name,
      recipient_nickname: wish.recipient_nickname,
      recipient_real_name: wish.recipient_real_name,
      has_recipient_email: wish.recipient_email !== null,
      sender_consent_reveal: wish.sender_consent_reveal,
      recipient_consent_status: wish.recipient_consent_status,
      status: wish.status,
      like_count: wish.like_count,
      open_report_count: openCount,
      created_at: wish.created_at,
      published_at: wish.published_at,
    };
  }

  function requireAdmin(): void {
    if (!adminAuthenticated) {
      throw new ApiError({
        code: "UNAUTHENTICATED",
        status: 401,
        message: "Admin authentication required.",
      });
    }
  }

  function paginate<T extends { id: string }>(
    list: T[],
    cursorParam: string | null,
    limitParam: string | null
  ): { items: T[]; next_cursor: string | null } {
    const rawLimit = limitParam
      ? Number.parseInt(limitParam, 10)
      : WISH_LIMITS.defaultPageLimit;
    const limit =
      Number.isNaN(rawLimit) || rawLimit < 1
        ? WISH_LIMITS.defaultPageLimit
        : Math.min(rawLimit, WISH_LIMITS.maxPageLimit);

    let startIndex = 0;
    if (cursorParam) {
      const idx = list.findIndex((item) => item.id === cursorParam);
      startIndex = idx >= 0 ? idx + 1 : 0;
    }

    const slice = list.slice(startIndex, startIndex + limit);
    const hasMore = startIndex + limit < list.length;
    const next_cursor =
      hasMore && slice.length > 0 ? slice[slice.length - 1].id : null;

    return { items: slice, next_cursor };
  }

  return {
    async request<T>(
      method: HttpMethod,
      path: string,
      body?: unknown,
      reqOptions: RequestOptions = {}
    ): Promise<T> {
      assertMockAllowed(options.nodeEnv);

      if (reqOptions.signal?.aborted) {
        throw ApiError.fromAbort(reqOptions.signal.reason);
      }

      const url = new URL(path.startsWith("/") ? path : `/${path}`, "http://mock.local");
      const pathname = url.pathname;

      // GET /config
      if (method === "GET" && pathname === "/config") {
        const donationEnabled =
          options.donationEnabled ??
          process.env.NEXT_PUBLIC_DONATION_ENABLED === "true";
        const config: CampaignConfig = {
          server_time: getNow().toISOString(),
          reveal_at: revealAt,
          revealed: isRevealed(),
          donation: donationEnabled
            ? {
                enabled: true,
                qr_image_url: "/assets/campaign/warm-winter-qr.png",
                recipient_unit: "Đoàn Thanh niên Trường Quốc tế — ĐHQGHN",
                account_holder: "DOAN THANH NIEN TRUONG QUOC TE DHQGHN",
                transfer_note:
                  "UHMDA2026 - Họ và tên - Mã sinh viên (nếu có) - Chi Đoàn (Nếu có)",
                official_source_url: "https://youth.isvnu.vn",
              }
            : {
                enabled: false,
                qr_image_url: null,
                recipient_unit: null,
                account_holder: null,
                transfer_note: null,
                official_source_url: null,
              },
          ...(donationEnabled
            ? {
                donation_details: {
                  bank_name: "BIDV",
                  account_number: "2601686383",
                  official_email: "dtn.bantn@vnuis.edu.vn",
                  official_facebook_url: "https://fb.com/Youth.vnuis",
                  verified_provenance:
                    "VNU-IS Youth Union Official Fundraising Poster (11/12/2026)",
                },
              }
            : {}),
          challenge: {
            enabled: true,
            m03_available: true,
            close_at: null,
            policy_version: "2026.1",
            retention_days: 90,
            retention_approved: false,
          },
        };
        return config as T;
      }

      // POST /wishes
      if (method === "POST" && pathname === "/wishes") {
        const payload = body as CreateWishRequest;
        const validation = validateCreateWishInput(payload);
        if (!validation.ok) {
          const first = validation.errors[0];
          throw new ApiError({
            code: "VALIDATION_ERROR",
            status: 422,
            field: first?.field,
            message: "Wish validation failed.",
          });
        }

        const key = reqOptions.idempotencyKey;
        const serialized = stableSerialize(validation.data);
        if (key) {
          const existing = wishIdempotency.get(key);
          if (existing) {
            if (existing.payloadHash !== serialized) {
              throw new ApiError({
                code: "CONFLICT",
                status: 409,
                message: "Idempotency key reused with a different payload.",
              });
            }
            return existing.response as T;
          }
        }

        const combinedText = [
          validation.data.title,
          validation.data.message,
          validation.data.sender_nickname,
          validation.data.sender_real_name,
          validation.data.recipient_nickname,
          validation.data.recipient_real_name,
        ]
          .join(" ")
          .toLowerCase();

        if (blockedKeywords.some((kw) => combinedText.includes(kw))) {
          throw new ApiError({
            code: "CONTENT_BLOCKED",
            status: 422,
            message: "Content contains restricted terms.",
          });
        }

        sequence += 1;
        const id = toWishId(
          `22222222-2222-4222-8222-${String(sequence).padStart(12, "0")}`
        );
        const nowIso = getNow().toISOString();

        wishes.push({
          id,
          title: validation.data.title,
          message: validation.data.message,
          sender_nickname: validation.data.sender_nickname,
          sender_real_name: validation.data.sender_real_name,
          recipient_nickname: validation.data.recipient_nickname,
          recipient_real_name: validation.data.recipient_real_name,
          recipient_email: validation.data.recipient_email ?? null,
          sender_consent_reveal: validation.data.sender_consent_reveal,
          recipient_consent_status: validation.data.recipient_email
            ? "pending"
            : "not_requested",
          status: "pending",
          like_count: 0,
          liked: false,
          created_at: nowIso,
          published_at: null,
        });

        const response: CreateWishResponse = { id, status: "pending" };
        if (key) {
          wishIdempotency.set(key, { payloadHash: serialized, response });
        }
        return response as T;
      }

      // GET /wishes
      if (method === "GET" && pathname === "/wishes") {
        const approved = wishes
          .filter((w) => w.status === "approved")
          .sort((a, b) => {
            const pubCmp = (b.published_at ?? b.created_at).localeCompare(
              a.published_at ?? a.created_at
            );
            if (pubCmp !== 0) return pubCmp;
            return b.id.localeCompare(a.id);
          });

        const page = paginate(
          approved,
          url.searchParams.get("cursor"),
          url.searchParams.get("limit")
        );

        return {
          items: page.items.map(toPublicWish),
          next_cursor: page.next_cursor,
        } as T;
      }

      // PUT / DELETE /wishes/{id}/like
      const likeMatch = pathname.match(/^\/wishes\/([^/]+)\/like$/);
      if (likeMatch && (method === "PUT" || method === "DELETE")) {
        const wishId = decodeURIComponent(likeMatch[1]);
        const wish = wishes.find(
          (w) => w.id === wishId && w.status === "approved"
        );
        if (!wish) {
          throw new ApiError({
            code: "NOT_FOUND",
            status: 404,
            message: "Wish not found.",
          });
        }

        if (method === "PUT" && !wish.liked) {
          wish.liked = true;
          wish.like_count += 1;
        } else if (method === "DELETE" && wish.liked) {
          wish.liked = false;
          wish.like_count = Math.max(0, wish.like_count - 1);
        }

        const res: LikeWishResponse = {
          liked: wish.liked,
          like_count: wish.like_count,
        };
        return res as T;
      }

      // POST /wishes/{id}/reports
      const reportMatch = pathname.match(/^\/wishes\/([^/]+)\/reports$/);
      if (reportMatch && method === "POST") {
        const wishId = decodeURIComponent(reportMatch[1]);
        const wish = wishes.find(
          (w) => w.id === wishId && w.status === "approved"
        );
        if (!wish) {
          throw new ApiError({
            code: "NOT_FOUND",
            status: 404,
            message: "Wish not found.",
          });
        }

        const payload = body as CreateReportRequest;
        const validation = validateCreateReportInput(payload);
        if (!validation.ok) {
          throw new ApiError({
            code: "VALIDATION_ERROR",
            status: 422,
            field: validation.errors[0]?.field,
            message: "Report validation failed.",
          });
        }

        const key = reqOptions.idempotencyKey;
        const serialized = stableSerialize({ wishId, ...validation.data });
        if (key) {
          const existing = reportIdempotency.get(key);
          if (existing) {
            if (existing.payloadHash !== serialized) {
              throw new ApiError({
                code: "CONFLICT",
                status: 409,
                message: "Idempotency key reused with a different payload.",
              });
            }
            return existing.response as T;
          }
        }

        const hasOpen = reports.some(
          (r) => r.wish_id === wish.id && r.status === "open"
        );
        if (hasOpen) {
          throw new ApiError({
            code: "CONFLICT",
            status: 409,
            message: "An open report already exists for this wish in mock session.",
          });
        }

        sequence += 1;
        reports.push({
          id: toReportId(
            `33333333-3333-4333-8333-${String(sequence).padStart(12, "0")}`
          ),
          wish_id: wish.id,
          reason: validation.data.reason,
          details: validation.data.details ?? null,
          status: "open",
          created_at: getNow().toISOString(),
          resolved_at: null,
        });

        const response: CreateReportResponse = { status: "received" };
        if (key) {
          reportIdempotency.set(key, { payloadHash: serialized, response });
        }
        return response as T;
      }

      // Admin login
      if (method === "POST" && pathname === "/admin/login") {
        const creds = body as AdminLoginRequest;
        if (!creds?.username?.trim() || !creds?.password?.trim()) {
          throw new ApiError({
            code: "VALIDATION_ERROR",
            status: 422,
            message: "Username and password are required.",
          });
        }
        if (creds.username === "admin" && creds.password === "winter-lights-mock") {
          adminAuthenticated = true;
          adminUsername = creds.username;
          const session: AdminSessionResponse = {
            authenticated: true,
            username: adminUsername,
          };
          return session as T;
        }
        throw new ApiError({
          code: "UNAUTHENTICATED",
          status: 401,
          message: "Invalid credentials.",
        });
      }

      // Admin session
      if (method === "GET" && pathname === "/admin/session") {
        requireAdmin();
        const session: AdminSessionResponse = {
          authenticated: true,
          username: adminUsername,
        };
        return session as T;
      }

      // Admin logout
      if (method === "POST" && pathname === "/admin/logout") {
        adminAuthenticated = false;
        adminUsername = undefined;
        return undefined as T;
      }

      // Admin wishes list
      if (method === "GET" && pathname === "/admin/wishes") {
        requireAdmin();
        const statusFilter = url.searchParams.get("status");
        const filtered = wishes
          .filter((w) => (statusFilter ? w.status === statusFilter : true))
          .sort((a, b) => b.created_at.localeCompare(a.created_at));
        const page = paginate(
          filtered,
          url.searchParams.get("cursor"),
          url.searchParams.get("limit")
        );
        return {
          items: page.items.map(toAdminWish),
          next_cursor: page.next_cursor,
        } as T;
      }

      // Admin bulk moderate pending wishes
      if (method === "PATCH" && pathname === "/admin/wishes") {
        requireAdmin();
        const reqBody = body as AdminWishBulkModerationRequest | undefined;
        const action = reqBody?.action;
        if (action !== "approve" && action !== "reject") {
          throw new ApiError({
            code: "VALIDATION_ERROR",
            status: 422,
            field: "action",
            message: "Invalid bulk moderation action.",
          });
        }

        const nextStatus = action === "approve" ? "approved" : "rejected";
        const nowIso = getNow().toISOString();
        let updatedCount = 0;

        for (const wish of wishes) {
          if (wish.status !== "pending") continue;
          wish.status = nextStatus;
          if (nextStatus === "approved") {
            wish.published_at = wish.published_at ?? nowIso;
          }
          updatedCount += 1;
        }

        const res: AdminWishBulkModerationResponse = {
          action,
          status: nextStatus,
          updated_count: updatedCount,
        };
        return res as T;
      }

      // Admin moderate wish
      const adminWishMatch = pathname.match(/^\/admin\/wishes\/([^/]+)$/);
      if (adminWishMatch && method === "PATCH") {
        requireAdmin();
        const wishId = decodeURIComponent(adminWishMatch[1]);
        const wish = wishes.find((w) => w.id === wishId);
        if (!wish) {
          throw new ApiError({
            code: "NOT_FOUND",
            status: 404,
            message: "Wish not found.",
          });
        }

        const reqBody = body as AdminWishModerationRequest;
        const action = reqBody?.action;

        if (action === "approve") {
          if (wish.status !== "pending" && wish.status !== "hidden") {
            throw new ApiError({
              code: "CONFLICT",
              status: 409,
              message: "Wish cannot be approved from current status.",
            });
          }
          wish.status = "approved";
          wish.published_at = wish.published_at ?? getNow().toISOString();
        } else if (action === "reject") {
          if (wish.status !== "pending") {
            throw new ApiError({
              code: "CONFLICT",
              status: 409,
              message: "Only pending wishes can be rejected.",
            });
          }
          wish.status = "rejected";
        } else if (action === "hide") {
          if (wish.status !== "approved") {
            throw new ApiError({
              code: "CONFLICT",
              status: 409,
              message: "Only approved wishes can be hidden.",
            });
          }
          wish.status = "hidden";
        } else if (action === "delete") {
          if (wish.status === "deleted") {
            throw new ApiError({
              code: "CONFLICT",
              status: 409,
              message: "Wish is already deleted.",
            });
          }
          wish.status = "deleted";
        } else {
          throw new ApiError({
            code: "VALIDATION_ERROR",
            status: 422,
            field: "action",
            message: "Invalid moderation action.",
          });
        }

        const res: AdminWishModerationResponse = {
          id: wish.id,
          status: wish.status,
        };
        return res as T;
      }

      // Admin reports list
      if (method === "GET" && pathname === "/admin/reports") {
        requireAdmin();
        const openByWish = new Map<WishId, StoredReport[]>();
        for (const r of reports) {
          if (r.status === "open") {
            const existing = openByWish.get(r.wish_id) ?? [];
            existing.push(r);
            openByWish.set(r.wish_id, existing);
          }
        }

        const groups: (AdminReportGroup & { id: string })[] = [];
        for (const [wishId, wishReports] of openByWish.entries()) {
          const wish = wishes.find((w) => w.id === wishId);
          if (!wish) continue;
          const mappedReports: AdminReportItem[] = wishReports.map((r) => ({
            id: r.id,
            wish_id: r.wish_id,
            reason: r.reason,
            details: r.details,
            status: r.status,
            created_at: r.created_at,
            resolved_at: r.resolved_at,
          }));
          groups.push({
            id: wish.id,
            wish: toAdminWish(wish),
            reports: mappedReports,
          });
        }

        const page = paginate(
          groups,
          url.searchParams.get("cursor"),
          url.searchParams.get("limit")
        );

        return {
          items: page.items.map(({ wish, reports: wishReports }) => ({
            wish,
            reports: wishReports,
          })),
          next_cursor: page.next_cursor,
        } as T;
      }

      // Recipient consent verification lookup & submit
      if (method === "GET" && pathname === "/consent") {
        const token = url.searchParams.get("token")?.trim();
        const targetWish = wishes[1] ?? wishes[0]!;
        if (token === "mock-pending-token") {
          const res: RecipientConsentLookupResponse = {
            status: mockPendingConsentStatus,
            wish_title: targetWish.title,
            sender_nickname: targetWish.sender_nickname,
            recipient_nickname: targetWish.recipient_nickname,
            reveal_at: revealAt,
            revealed: isRevealed(),
          };
          return res as T;
        }
        if (token === "mock-expired-token") {
          const res: RecipientConsentLookupResponse = {
            status: "expired",
            wish_title: targetWish.title,
            sender_nickname: targetWish.sender_nickname,
            recipient_nickname: targetWish.recipient_nickname,
            reveal_at: revealAt,
            revealed: isRevealed(),
          };
          return res as T;
        }
        throw new ApiError({
          code: "NOT_FOUND",
          status: 404,
          message: "Consent token not found.",
        });
      }

      if (method === "POST" && pathname === "/consent") {
        const reqBody = body as RecipientConsentSubmitRequest | undefined;
        const token = reqBody?.token?.trim();
        const decision = reqBody?.decision;
        if (token === "mock-expired-token") {
          throw new ApiError({
            code: "CONFLICT",
            status: 409,
            message: "Consent link has expired.",
          });
        }
        if (token !== "mock-pending-token") {
          throw new ApiError({
            code: "NOT_FOUND",
            status: 404,
            message: "Consent token not found.",
          });
        }
        if (mockPendingTokenUsed) {
          throw new ApiError({
            code: "CONFLICT",
            status: 409,
            message: "Consent has already been recorded.",
          });
        }
        if (decision !== "verify" && decision !== "decline") {
          throw new ApiError({
            code: "VALIDATION_ERROR",
            status: 422,
            field: "decision",
            message: "Invalid consent decision.",
          });
        }

        const nextStatus = decision === "verify" ? "verified" : "declined";
        mockPendingConsentStatus = nextStatus;
        mockPendingTokenUsed = true;
        if (wishes[1]) {
          wishes[1].recipient_consent_status = nextStatus;
        }

        const res: RecipientConsentSubmitResponse = {
          status: nextStatus,
          reveal_at: revealAt,
          revealed: isRevealed(),
        };
        return res as T;
      }

      // Admin bulk email actions
      if (method === "POST" && pathname === "/admin/wishes/emails") {
        requireAdmin();
        const reqBody = body as { kind?: unknown } | undefined;
        const kind = reqBody?.kind;
        if (kind !== "resend_consent" && kind !== "reveal_notification") {
          throw new ApiError({
            code: "VALIDATION_ERROR",
            status: 422,
            field: "kind",
            message: "Invalid bulk email kind.",
          });
        }

        if (kind === "reveal_notification" && !isRevealed()) {
          throw new ApiError({
            code: "CONFLICT",
            status: 409,
            message: "Cannot send reveal notification emails before reveal time.",
          });
        }

        const eligibleCount = wishes.filter((w) => {
          if (w.status !== "approved" || !w.recipient_email) return false;
          if (kind === "resend_consent") {
            return w.recipient_consent_status === "pending";
          }
          return true;
        }).length;

        return {
          kind,
          eligible_count: eligibleCount,
          sent_count: eligibleCount,
          skipped_count: 0,
          failed_count: 0,
        } as T;
      }

      // Admin resend consent email
      const resendMatch = pathname.match(
        /^\/admin\/wishes\/([^/]+)\/resend-consent$/
      );
      if (resendMatch && method === "POST") {
        requireAdmin();
        const wishId = decodeURIComponent(resendMatch[1]);
        const wish = wishes.find((w) => w.id === wishId);
        if (!wish || wish.status === "deleted") {
          throw new ApiError({
            code: "NOT_FOUND",
            status: 404,
            message: "Wish not found.",
          });
        }
        if (
          wish.status !== "approved" ||
          !wish.recipient_email ||
          wish.recipient_consent_status !== "pending"
        ) {
          throw new ApiError({
            code: "CONFLICT",
            status: 409,
            message: "Wish is not eligible for resending consent email.",
          });
        }
        const res: AdminResendConsentResponse = { sent: true };
        return res as T;
      }

      // Admin moderate reports
      const adminReportMatch = pathname.match(/^\/admin\/reports\/([^/]+)$/);
      if (adminReportMatch && method === "PATCH") {
        requireAdmin();
        const wishId = decodeURIComponent(adminReportMatch[1]);
        const wish = wishes.find((w) => w.id === wishId);
        if (!wish) {
          throw new ApiError({
            code: "NOT_FOUND",
            status: 404,
            message: "Wish not found.",
          });
        }

        const reqBody = body as AdminReportModerationRequest;
        const action = reqBody?.action;
        if (action !== "retain" && action !== "hide" && action !== "delete") {
          throw new ApiError({
            code: "VALIDATION_ERROR",
            status: 422,
            field: "action",
            message: "Invalid report moderation action.",
          });
        }

        if (action === "hide") {
          wish.status = "hidden";
        } else if (action === "delete") {
          wish.status = "deleted";
        }

        const nowIso = getNow().toISOString();
        let resolvedCount = 0;
        for (const report of reports) {
          if (report.wish_id === wish.id && report.status === "open") {
            report.status = "resolved";
            report.resolved_at = nowIso;
            resolvedCount += 1;
          }
        }

        const res: AdminReportModerationResponse = {
          wish_id: wish.id,
          status: wish.status,
          resolved_count: resolvedCount,
        };
        return res as T;
      }

      throw new ApiError({
        code: "NOT_FOUND",
        status: 404,
        message: `Mock route not found: ${method} ${pathname}`,
      });
    },
  };
}
