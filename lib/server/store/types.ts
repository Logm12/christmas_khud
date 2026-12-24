import "server-only";
import type {
  AdminReportGroup,
  AdminReportModerationAction,
  AdminWishBulkModerationAction,
  AdminWishItem,
  AdminWishModerationAction,
  RecipientConsentLookupStatus,
  RecipientConsentStatus,
  ReportReason,
  WishStatus,
} from "@/shared/contracts";
import type { KeysetCursor, PublicWishSourceRow } from "../projection";

export interface AdminAllowlistRecord {
  id: string;
  auth_user_id: string | null;
  username: string;
  email: string;
  role: "admin";
  is_active: boolean;
}

export interface CreateWishStoreResult {
  outcome: "created" | "replayed" | "idempotency_conflict";
  id?: string;
  status?: WishStatus;
}

export interface CreateReportStoreResult {
  outcome:
    | "created"
    | "replayed"
    | "idempotency_conflict"
    | "duplicate_open_report"
    | "wish_not_found";
}

export interface LikeMutationResult {
  found: boolean;
  liked: boolean;
  like_count: number;
}

export interface ModerateWishResult {
  result_code: "OK" | "NOT_FOUND" | "CONFLICT";
  new_status: WishStatus | null;
}

export interface BulkModerateWishesResult {
  updated_ids: string[];
  new_status: Extract<WishStatus, "approved" | "rejected">;
}

export interface ResolveReportsResult {
  result_code: "OK" | "NOT_FOUND" | "CONFLICT";
  status: WishStatus | null;
  resolved_count: number;
}

export interface RateLimitResult {
  allowed: boolean;
  current_count: number;
  retry_after_seconds: number;
}

export interface AdminAuthSignInResult {
  ok: boolean;
  accessToken?: string;
  refreshToken?: string | null;
  authUserId?: string;
  email?: string;
}

export interface AdminAuthVerifyResult {
  valid: boolean;
  authUserId?: string;
  email?: string;
}

export interface WishConsentEmailTarget {
  id: string;
  title: string;
  sender_nickname: string;
  recipient_nickname: string;
  recipient_email: string | null;
  status: WishStatus;
  recipient_consent_status: RecipientConsentStatus;
}

export interface WishRevealEmailTarget {
  id: string;
  title: string;
  message: string;
  sender_nickname: string;
  sender_real_name: string | null;
  sender_consent_reveal: boolean;
  recipient_nickname: string;
  recipient_email: string;
  recipient_consent_status: RecipientConsentStatus;
}

export interface RecipientConsentLookupResult {
  found: boolean;
  status?: RecipientConsentLookupStatus;
  wish_title?: string;
  sender_nickname?: string;
  recipient_nickname?: string;
}

export interface RecipientConsentRespondResult {
  result_code:
    | "OK"
    | "NOT_FOUND"
    | "EXPIRED"
    | "ALREADY_USED"
    | "ALREADY_DECIDED"
    | "INVALID_DECISION";
  consent_status: RecipientConsentStatus | null;
  wish_id: string | null;
}

export interface BackendStore {
  createWish(params: {
    title: string;
    message: string;
    sender_nickname: string;
    sender_real_name: string;
    recipient_nickname: string;
    recipient_real_name: string;
    recipient_email: string | null;
    sender_consent_reveal: true;
    recipient_consent_status: RecipientConsentStatus;
    idempotency_key: string;
    idempotency_request_hash: string;
  }): Promise<CreateWishStoreResult>;

  listApprovedWishes(params: {
    limit: number;
    cursor?: KeysetCursor;
    includeRealNames: boolean;
  }): Promise<{
    rows: PublicWishSourceRow[];
    hasMore: boolean;
  }>;

  getLikedWishIds(
    visitorHash: string,
    wishIds: string[],
  ): Promise<Set<string>>;

  putLike(wishId: string, visitorHash: string): Promise<LikeMutationResult>;
  deleteLike(wishId: string, visitorHash: string): Promise<LikeMutationResult>;

  createReport(params: {
    wish_id: string;
    reason: ReportReason;
    details: string | null;
    reporter_hash: string;
    idempotency_key: string;
    idempotency_request_hash: string;
  }): Promise<CreateReportStoreResult>;

  findAdminByIdentifier(
    usernameOrEmail: string,
  ): Promise<AdminAllowlistRecord | null>;
  findAdminByAuthUser(params: {
    authUserId: string;
    email?: string;
  }): Promise<AdminAllowlistRecord | null>;
  signInAdminWithPassword(
    email: string,
    password: string,
  ): Promise<AdminAuthSignInResult>;
  verifyAdminAccessToken(accessToken: string): Promise<AdminAuthVerifyResult>;
  refreshAdminSession(refreshToken: string): Promise<AdminAuthSignInResult>;
  signOutAdminToken(
    accessToken: string,
    refreshToken?: string | null,
  ): Promise<void>;

  listAdminWishes(params: {
    status: WishStatus;
    limit: number;
    cursor?: KeysetCursor;
  }): Promise<{
    items: AdminWishItem[];
    nextCursor: string | null;
  }>;

  moderateWish(params: {
    wishId: string;
    action: AdminWishModerationAction;
    actorId: string;
  }): Promise<ModerateWishResult>;

  bulkModeratePendingWishes(params: {
    action: AdminWishBulkModerationAction;
    actorId: string;
  }): Promise<BulkModerateWishesResult>;

  getWishConsentEmailTarget(
    wishId: string,
  ): Promise<WishConsentEmailTarget | null>;
  listPendingConsentEmailTargets(): Promise<WishConsentEmailTarget[]>;
  listRevealEmailTargets(): Promise<WishRevealEmailTarget[]>;
  createRecipientConsentToken(params: {
    wishId: string;
    tokenHash: string;
    expiresAt: string;
  }): Promise<void>;
  lookupRecipientConsentToken(
    tokenHash: string,
  ): Promise<RecipientConsentLookupResult>;
  respondRecipientConsent(params: {
    tokenHash: string;
    decision: "verified" | "declined";
  }): Promise<RecipientConsentRespondResult>;

  listOpenReportedWishes(params: {
    limit: number;
    cursor?: KeysetCursor;
  }): Promise<{
    items: AdminReportGroup[];
    nextCursor: string | null;
  }>;

  resolveWishReports(params: {
    wishId: string;
    action: AdminReportModerationAction;
    actorId: string;
  }): Promise<ResolveReportsResult>;

  writeAuditLog(params: {
    actorId: string;
    action: string;
    targetType: string;
    targetId?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<void>;

  checkRateLimit(params: {
    bucketKey: string;
    windowSeconds: number;
    maxRequests: number;
  }): Promise<RateLimitResult>;
}
