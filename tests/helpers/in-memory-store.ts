import { randomUUID } from "node:crypto";
import {
  toReportId,
  toWishId,
  type AdminReportGroup,
  type AdminReportItem,
  type AdminReportModerationAction,
  type AdminWishBulkModerationAction,
  type AdminWishItem,
  type AdminWishModerationAction,
  type RecipientConsentLookupStatus,
  type RecipientConsentStatus,
  type ReportReason,
  type WishStatus,
} from "@/shared/contracts";
import {
  encodeCursor,
  type KeysetCursor,
  type PublicWishSourceRow,
} from "@/lib/server/projection";
import type {
  AdminAllowlistRecord,
  AdminAuthSignInResult,
  AdminAuthVerifyResult,
  BackendStore,
  BulkModerateWishesResult,
  CreateReportStoreResult,
  CreateWishStoreResult,
  LikeMutationResult,
  ModerateWishResult,
  RateLimitResult,
  RecipientConsentLookupResult,
  RecipientConsentRespondResult,
  ResolveReportsResult,
  WishConsentEmailTarget,
  WishRevealEmailTarget,
} from "@/lib/server/store/types";

export interface WishRow {
  id: string;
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
  idempotency_key: string;
  idempotency_request_hash: string;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  deleted_at: string | null;
}

interface ReportRow {
  id: string;
  wish_id: string;
  reason: ReportReason;
  details: string | null;
  reporter_hash: string;
  idempotency_key: string;
  idempotency_request_hash: string;
  status: "open" | "resolved";
  resolution_action: AdminReportModerationAction | null;
  created_at: string;
  resolved_at: string | null;
}

interface AuthUserRecord {
  id: string;
  email: string;
  password: string;
}

export interface AuditLogRow {
  id: string;
  actor_id: string;
  action: string;
  target_type: string;
  target_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ConsentTokenRow {
  id: string;
  wish_id: string;
  token_hash: string;
  expires_at: string;
  used_at: string | null;
  decision: "verified" | "declined" | null;
  created_at: string;
}

export class InMemoryBackendStore implements BackendStore {
  public wishes = new Map<string, WishRow>();
  public likes = new Set<string>();
  public reports = new Map<string, ReportRow>();
  public consentTokens = new Map<string, ConsentTokenRow>();
  public allowlist: AdminAllowlistRecord[] = [];
  public authUsers: AuthUserRecord[] = [];
  public activeTokens = new Map<string, { authUserId: string; email: string }>();
  public refreshTokens = new Map<string, { authUserId: string; email: string }>();
  public auditLogs: AuditLogRow[] = [];
  public rateLimits = new Map<string, { count: number; expiresAtMs: number }>();
  private tickMs = 0;

  private nextIsoTimestamp(): string {
    const base = Date.parse("2026-12-06T12:00:00.000Z");
    this.tickMs += 1000;
    return new Date(base + this.tickMs).toISOString();
  }

  seedAdmin(params: {
    authUserId?: string;
    username: string;
    email: string;
    password: string;
    isActive?: boolean;
    inAllowlist?: boolean;
  }): { authUserId: string; token: string } {
    const authUserId = params.authUserId ?? randomUUID();
    this.authUsers.push({
      id: authUserId,
      email: params.email.toLowerCase(),
      password: params.password,
    });
    if (params.inAllowlist !== false) {
      this.allowlist.push({
        id: randomUUID(),
        auth_user_id: authUserId,
        username: params.username,
        email: params.email.toLowerCase(),
        role: "admin",
        is_active: params.isActive ?? true,
      });
    }
    const token = `test-jwt-${randomUUID()}`;
    this.activeTokens.set(token, {
      authUserId,
      email: params.email.toLowerCase(),
    });
    return { authUserId, token };
  }

  async createWish(params: {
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
  }): Promise<CreateWishStoreResult> {
    for (const existing of this.wishes.values()) {
      if (existing.idempotency_key === params.idempotency_key) {
        if (
          existing.idempotency_request_hash === params.idempotency_request_hash
        ) {
          return {
            outcome: "replayed",
            id: existing.id,
            status: existing.status,
          };
        }
        return { outcome: "idempotency_conflict" };
      }
    }

    const now = this.nextIsoTimestamp();
    const id = randomUUID();
    this.wishes.set(id, {
      id,
      title: params.title,
      message: params.message,
      sender_nickname: params.sender_nickname,
      sender_real_name: params.sender_real_name,
      recipient_nickname: params.recipient_nickname,
      recipient_real_name: params.recipient_real_name,
      recipient_email: params.recipient_email,
      sender_consent_reveal: true,
      recipient_consent_status: params.recipient_consent_status,
      status: "pending",
      like_count: 0,
      idempotency_key: params.idempotency_key,
      idempotency_request_hash: params.idempotency_request_hash,
      created_at: now,
      updated_at: now,
      published_at: null,
      deleted_at: null,
    });

    return { outcome: "created", id, status: "pending" };
  }

  async listApprovedWishes(params: {
    limit: number;
    cursor?: KeysetCursor;
    includeRealNames: boolean;
  }): Promise<{ rows: PublicWishSourceRow[]; hasMore: boolean }> {
    let list = Array.from(this.wishes.values())
      .filter((w) => w.status === "approved" && w.published_at !== null)
      .sort((a, b) => {
        if (b.published_at !== a.published_at) {
          return (b.published_at ?? "").localeCompare(a.published_at ?? "");
        }
        return b.id.localeCompare(a.id);
      });

    if (params.cursor) {
      const { ts, id } = params.cursor;
      list = list.filter(
        (w) =>
          (w.published_at ?? "") < ts || (w.published_at === ts && w.id < id),
      );
    }

    const hasMore = list.length > params.limit;
    const sliced = hasMore ? list.slice(0, params.limit) : list;

    const rows: PublicWishSourceRow[] = sliced.map((w) => ({
      id: w.id,
      title: w.title,
      message: w.message,
      sender_nickname: w.sender_nickname,
      recipient_nickname: w.recipient_nickname,
      sender_real_name: params.includeRealNames ? w.sender_real_name : null,
      recipient_real_name: params.includeRealNames
        ? w.recipient_real_name
        : null,
      sender_consent_reveal: w.sender_consent_reveal,
      recipient_consent_status: w.recipient_consent_status,
      status: w.status,
      like_count: w.like_count,
      published_at: w.published_at as string,
    }));

    return { rows, hasMore };
  }

  async getLikedWishIds(
    visitorHash: string,
    wishIds: string[],
  ): Promise<Set<string>> {
    const set = new Set<string>();
    for (const id of wishIds) {
      if (this.likes.has(`${id}:${visitorHash}`)) {
        set.add(id);
      }
    }
    return set;
  }

  private recountLikes(wishId: string): number {
    let count = 0;
    const prefix = `${wishId}:`;
    for (const key of this.likes) {
      if (key.startsWith(prefix)) count += 1;
    }
    return count;
  }

  async putLike(
    wishId: string,
    visitorHash: string,
  ): Promise<LikeMutationResult> {
    const wish = this.wishes.get(wishId);
    if (!wish || wish.status !== "approved") {
      return { found: false, liked: false, like_count: 0 };
    }
    this.likes.add(`${wishId}:${visitorHash}`);
    wish.like_count = this.recountLikes(wishId);
    return { found: true, liked: true, like_count: wish.like_count };
  }

  async deleteLike(
    wishId: string,
    visitorHash: string,
  ): Promise<LikeMutationResult> {
    const wish = this.wishes.get(wishId);
    if (!wish || wish.status !== "approved") {
      return { found: false, liked: false, like_count: 0 };
    }
    this.likes.delete(`${wishId}:${visitorHash}`);
    wish.like_count = this.recountLikes(wishId);
    return { found: true, liked: false, like_count: wish.like_count };
  }

  async createReport(params: {
    wish_id: string;
    reason: ReportReason;
    details: string | null;
    reporter_hash: string;
    idempotency_key: string;
    idempotency_request_hash: string;
  }): Promise<CreateReportStoreResult> {
    for (const existing of this.reports.values()) {
      if (existing.idempotency_key === params.idempotency_key) {
        if (
          existing.wish_id === params.wish_id &&
          existing.idempotency_request_hash === params.idempotency_request_hash
        ) {
          return { outcome: "replayed" };
        }
        return { outcome: "idempotency_conflict" };
      }
    }

    const wish = this.wishes.get(params.wish_id);
    if (!wish || wish.status !== "approved") {
      return { outcome: "wish_not_found" };
    }

    for (const existing of this.reports.values()) {
      if (
        existing.wish_id === params.wish_id &&
        existing.reporter_hash === params.reporter_hash &&
        existing.status === "open"
      ) {
        return { outcome: "duplicate_open_report" };
      }
    }

    const id = randomUUID();
    this.reports.set(id, {
      id,
      wish_id: params.wish_id,
      reason: params.reason,
      details: params.details,
      reporter_hash: params.reporter_hash,
      idempotency_key: params.idempotency_key,
      idempotency_request_hash: params.idempotency_request_hash,
      status: "open",
      resolution_action: null,
      created_at: this.nextIsoTimestamp(),
      resolved_at: null,
    });

    return { outcome: "created" };
  }

  async findAdminByIdentifier(
    usernameOrEmail: string,
  ): Promise<AdminAllowlistRecord | null> {
    const target = usernameOrEmail.trim().toLowerCase();
    return (
      this.allowlist.find(
        (a) =>
          a.username.toLowerCase() === target ||
          a.email.toLowerCase() === target,
      ) ?? null
    );
  }

  async findAdminByAuthUser(params: {
    authUserId: string;
    email?: string;
  }): Promise<AdminAllowlistRecord | null> {
    return (
      this.allowlist.find(
        (a) =>
          a.auth_user_id === params.authUserId ||
          (params.email &&
            a.email.toLowerCase() === params.email.toLowerCase()),
      ) ?? null
    );
  }

  async signInAdminWithPassword(
    email: string,
    password: string,
  ): Promise<AdminAuthSignInResult> {
    const user = this.authUsers.find(
      (u) =>
        u.email.toLowerCase() === email.toLowerCase() &&
        u.password === password,
    );
    if (!user) return { ok: false };
    const accessToken = `test-jwt-${randomUUID()}`;
    const refreshToken = `test-refresh-${randomUUID()}`;
    this.activeTokens.set(accessToken, {
      authUserId: user.id,
      email: user.email,
    });
    this.refreshTokens.set(refreshToken, {
      authUserId: user.id,
      email: user.email,
    });
    return {
      ok: true,
      accessToken,
      refreshToken,
      authUserId: user.id,
      email: user.email,
    };
  }

  async verifyAdminAccessToken(
    accessToken: string,
  ): Promise<AdminAuthVerifyResult> {
    const found = this.activeTokens.get(accessToken);
    if (!found) return { valid: false };
    return { valid: true, authUserId: found.authUserId, email: found.email };
  }

  async refreshAdminSession(
    refreshToken: string,
  ): Promise<AdminAuthSignInResult> {
    const found = this.refreshTokens.get(refreshToken);
    if (!found) return { ok: false };
    const nextAccess = `test-jwt-${randomUUID()}`;
    const nextRefresh = `test-refresh-${randomUUID()}`;
    this.refreshTokens.delete(refreshToken);
    this.activeTokens.set(nextAccess, found);
    this.refreshTokens.set(nextRefresh, found);
    return {
      ok: true,
      accessToken: nextAccess,
      refreshToken: nextRefresh,
      authUserId: found.authUserId,
      email: found.email,
    };
  }

  async signOutAdminToken(
    accessToken: string,
    refreshToken?: string | null,
  ): Promise<void> {
    this.activeTokens.delete(accessToken);
    if (refreshToken) {
      this.refreshTokens.delete(refreshToken);
    }
  }

  private toAdminWishItem(w: WishRow): AdminWishItem {
    let openCount = 0;
    for (const r of this.reports.values()) {
      if (r.wish_id === w.id && r.status === "open") openCount += 1;
    }
    return {
      id: toWishId(w.id),
      title: w.title,
      message: w.message,
      sender_nickname: w.sender_nickname,
      sender_real_name: w.sender_real_name,
      recipient_nickname: w.recipient_nickname,
      recipient_real_name: w.recipient_real_name,
      has_recipient_email: w.recipient_email !== null,
      sender_consent_reveal: w.sender_consent_reveal,
      recipient_consent_status: w.recipient_consent_status,
      status: w.status,
      like_count: w.like_count,
      open_report_count: openCount,
      created_at: w.created_at,
      published_at: w.published_at,
    };
  }

  async listAdminWishes(params: {
    status: WishStatus;
    limit: number;
    cursor?: KeysetCursor;
  }): Promise<{ items: AdminWishItem[]; nextCursor: string | null }> {
    let list = Array.from(this.wishes.values())
      .filter((w) => w.status === params.status)
      .sort((a, b) => {
        if (b.created_at !== a.created_at) {
          return b.created_at.localeCompare(a.created_at);
        }
        return b.id.localeCompare(a.id);
      });

    if (params.cursor) {
      const { ts, id } = params.cursor;
      list = list.filter(
        (w) => w.created_at < ts || (w.created_at === ts && w.id < id),
      );
    }

    const hasMore = list.length > params.limit;
    const sliced = hasMore ? list.slice(0, params.limit) : list;
    const items = sliced.map((w) => this.toAdminWishItem(w));

    const last = items[items.length - 1];
    return {
      items,
      nextCursor:
        hasMore && last
          ? encodeCursor({ ts: last.created_at, id: last.id })
          : null,
    };
  }

  async moderateWish(params: {
    wishId: string;
    action: AdminWishModerationAction;
    actorId: string;
  }): Promise<ModerateWishResult> {
    const wish = this.wishes.get(params.wishId);
    if (!wish) return { result_code: "NOT_FOUND", new_status: null };

    const cur = wish.status;
    let next: WishStatus | null = null;
    if (params.action === "approve" && (cur === "pending" || cur === "hidden")) {
      next = "approved";
    } else if (params.action === "reject" && cur === "pending") {
      next = "rejected";
    } else if (params.action === "hide" && cur === "approved") {
      next = "hidden";
    } else if (
      params.action === "delete" &&
      (cur === "pending" ||
        cur === "approved" ||
        cur === "hidden" ||
        cur === "rejected")
    ) {
      next = "deleted";
    }

    if (!next) {
      return { result_code: "CONFLICT", new_status: cur };
    }

    const now = this.nextIsoTimestamp();
    wish.status = next;
    wish.updated_at = now;
    if (next === "approved" && !wish.published_at) {
      wish.published_at = now;
    } else if (next === "deleted") {
      wish.deleted_at = now;
      wish.title = "[deleted]";
      wish.message = "[deleted]";
      wish.sender_nickname = "[deleted]";
      wish.sender_real_name = "[deleted]";
      wish.recipient_nickname = "[deleted]";
      wish.recipient_real_name = "[deleted]";
      wish.recipient_email = null;
      wish.recipient_consent_status = "declined";
      for (const rep of this.reports.values()) {
        if (rep.wish_id === wish.id && rep.status === "open") {
          rep.status = "resolved";
          rep.resolution_action = "delete";
          rep.resolved_at = now;
        }
      }
    }

    await this.writeAuditLog({
      actorId: params.actorId,
      action: `wish.${params.action}`,
      targetType: "wish",
      targetId: wish.id,
      metadata: { from_status: cur, to_status: next },
    });

    return { result_code: "OK", new_status: next };
  }

  async bulkModeratePendingWishes(params: {
    action: AdminWishBulkModerationAction;
    actorId: string;
  }): Promise<BulkModerateWishesResult> {
    const nextStatus = params.action === "approve" ? "approved" : "rejected";
    const now = this.nextIsoTimestamp();
    const updatedIds: string[] = [];

    for (const wish of this.wishes.values()) {
      if (wish.status !== "pending") continue;
      wish.status = nextStatus;
      wish.updated_at = now;
      if (nextStatus === "approved" && !wish.published_at) {
        wish.published_at = now;
      }
      updatedIds.push(wish.id);
    }

    if (updatedIds.length > 0) {
      await this.writeAuditLog({
        actorId: params.actorId,
        action: `wish.bulk_${params.action}`,
        targetType: "wish",
        targetId: null,
        metadata: {
          from_status: "pending",
          to_status: nextStatus,
          updated_count: updatedIds.length,
        },
      });
    }

    return {
      updated_ids: updatedIds,
      new_status: nextStatus,
    };
  }

  async getWishConsentEmailTarget(
    wishId: string,
  ): Promise<WishConsentEmailTarget | null> {
    const w = this.wishes.get(wishId);
    if (!w) return null;
    return {
      id: w.id,
      title: w.title,
      sender_nickname: w.sender_nickname,
      recipient_nickname: w.recipient_nickname,
      recipient_email: w.recipient_email,
      status: w.status,
      recipient_consent_status: w.recipient_consent_status,
    };
  }

  async listPendingConsentEmailTargets(): Promise<WishConsentEmailTarget[]> {
    return Array.from(this.wishes.values())
      .filter(
        (w) =>
          w.status === "approved" &&
          w.recipient_consent_status === "pending" &&
          Boolean(w.recipient_email?.trim()),
      )
      .sort((a, b) =>
        (b.published_at ?? "").localeCompare(a.published_at ?? ""),
      )
      .map((w) => ({
        id: w.id,
        title: w.title,
        sender_nickname: w.sender_nickname,
        recipient_nickname: w.recipient_nickname,
        recipient_email: w.recipient_email!.trim(),
        status: w.status,
        recipient_consent_status: w.recipient_consent_status,
      }));
  }

  async listRevealEmailTargets(): Promise<WishRevealEmailTarget[]> {
    return Array.from(this.wishes.values())
      .filter(
        (w) => w.status === "approved" && Boolean(w.recipient_email?.trim()),
      )
      .sort((a, b) =>
        (b.published_at ?? "").localeCompare(a.published_at ?? ""),
      )
      .map((w) => ({
        id: w.id,
        title: w.title,
        message: w.message,
        sender_nickname: w.sender_nickname,
        sender_real_name: w.sender_real_name,
        sender_consent_reveal: w.sender_consent_reveal,
        recipient_nickname: w.recipient_nickname,
        recipient_email: w.recipient_email!.trim(),
        recipient_consent_status: w.recipient_consent_status,
      }));
  }

  async createRecipientConsentToken(params: {
    wishId: string;
    tokenHash: string;
    expiresAt: string;
  }): Promise<void> {
    this.consentTokens.set(params.tokenHash, {
      id: randomUUID(),
      wish_id: params.wishId,
      token_hash: params.tokenHash,
      expires_at: params.expiresAt,
      used_at: null,
      decision: null,
      created_at: this.nextIsoTimestamp(),
    });
  }

  async lookupRecipientConsentToken(
    tokenHash: string,
  ): Promise<RecipientConsentLookupResult> {
    const tok = this.consentTokens.get(tokenHash);
    if (!tok) return { found: false };
    const wish = this.wishes.get(tok.wish_id);
    if (!wish || wish.status === "deleted") return { found: false };

    let status: RecipientConsentLookupStatus;
    if (
      wish.recipient_consent_status === "verified" ||
      wish.recipient_consent_status === "declined"
    ) {
      status = wish.recipient_consent_status;
    } else if (tok.used_at || Date.parse(tok.expires_at) < Date.now()) {
      status = "expired";
    } else if (wish.recipient_consent_status === "pending") {
      status = "pending";
    } else {
      status = "expired";
    }

    return {
      found: true,
      status,
      wish_title: wish.title,
      sender_nickname: wish.sender_nickname,
      recipient_nickname: wish.recipient_nickname,
    };
  }

  async respondRecipientConsent(params: {
    tokenHash: string;
    decision: "verified" | "declined";
  }): Promise<RecipientConsentRespondResult> {
    const tok = this.consentTokens.get(params.tokenHash);
    if (!tok) {
      return {
        result_code: "NOT_FOUND",
        consent_status: null,
        wish_id: null,
      };
    }

    const wish = this.wishes.get(tok.wish_id);
    if (!wish || wish.status === "deleted") {
      return {
        result_code: "NOT_FOUND",
        consent_status: null,
        wish_id: null,
      };
    }

    if (tok.used_at) {
      return {
        result_code: "ALREADY_USED",
        consent_status: wish.recipient_consent_status,
        wish_id: wish.id,
      };
    }

    if (Date.parse(tok.expires_at) < Date.now()) {
      return {
        result_code: "EXPIRED",
        consent_status: wish.recipient_consent_status,
        wish_id: wish.id,
      };
    }

    if (wish.recipient_consent_status !== "pending") {
      tok.used_at = this.nextIsoTimestamp();
      return {
        result_code: "ALREADY_DECIDED",
        consent_status: wish.recipient_consent_status,
        wish_id: wish.id,
      };
    }

    const now = this.nextIsoTimestamp();
    const fromStatus = wish.recipient_consent_status;
    wish.recipient_consent_status = params.decision;
    wish.updated_at = now;

    for (const candidate of this.consentTokens.values()) {
      if (candidate.wish_id === wish.id && !candidate.used_at) {
        candidate.used_at = now;
        if (candidate.token_hash === params.tokenHash) {
          candidate.decision = params.decision;
        }
      }
    }

    await this.writeAuditLog({
      actorId: "recipient_email_token",
      action: `recipient_consent.${params.decision}`,
      targetType: "wish",
      targetId: wish.id,
      metadata: { from_status: fromStatus, to_status: params.decision },
    });

    return {
      result_code: "OK",
      consent_status: params.decision,
      wish_id: wish.id,
    };
  }

  async listOpenReportedWishes(params: {
    limit: number;
    cursor?: KeysetCursor;
  }): Promise<{ items: AdminReportGroup[]; nextCursor: string | null }> {
    const grouped = new Map<string, ReportRow[]>();
    for (const rep of this.reports.values()) {
      if (rep.status !== "open") continue;
      const arr = grouped.get(rep.wish_id) ?? [];
      arr.push(rep);
      grouped.set(rep.wish_id, arr);
    }

    let entries = Array.from(grouped.entries()).map(([wishId, reps]) => {
      reps.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
      return {
        wishId,
        latestReportedAt: reps[0]!.created_at,
        reps,
      };
    });

    entries.sort((a, b) => {
      const diff =
        Date.parse(b.latestReportedAt) - Date.parse(a.latestReportedAt);
      if (diff !== 0) return diff;
      return b.wishId.localeCompare(a.wishId);
    });

    if (params.cursor) {
      const cursorMs = Date.parse(params.cursor.ts);
      const { id } = params.cursor;
      entries = entries.filter((e) => {
        const entryMs = Date.parse(e.latestReportedAt);
        return entryMs < cursorMs || (entryMs === cursorMs && e.wishId < id);
      });
    }

    const hasMore = entries.length > params.limit;
    const page = hasMore ? entries.slice(0, params.limit) : entries;

    const items: AdminReportGroup[] = [];
    let lastTs = "";
    let lastId = "";

    for (const entry of page) {
      const wish = this.wishes.get(entry.wishId);
      if (!wish) continue;
      const reports: AdminReportItem[] = entry.reps.map((r) => ({
        id: toReportId(r.id),
        wish_id: toWishId(r.wish_id),
        reason: r.reason,
        details: r.details,
        status: r.status,
        created_at: r.created_at,
        resolved_at: r.resolved_at,
      }));
      items.push({
        wish: this.toAdminWishItem(wish),
        reports,
      });
      lastTs = entry.latestReportedAt;
      lastId = entry.wishId;
    }

    return {
      items,
      nextCursor:
        hasMore && lastId ? encodeCursor({ ts: lastTs, id: lastId }) : null,
    };
  }

  async resolveWishReports(params: {
    wishId: string;
    action: AdminReportModerationAction;
    actorId: string;
  }): Promise<ResolveReportsResult> {
    const wish = this.wishes.get(params.wishId);
    if (!wish) {
      return { result_code: "NOT_FOUND", status: null, resolved_count: 0 };
    }
    if (wish.status === "deleted") {
      return {
        result_code: "CONFLICT",
        status: wish.status,
        resolved_count: 0,
      };
    }

    const openReports = Array.from(this.reports.values()).filter(
      (r) => r.wish_id === params.wishId && r.status === "open",
    );
    if (openReports.length === 0) {
      return {
        result_code: "CONFLICT",
        status: wish.status,
        resolved_count: 0,
      };
    }

    const fromStatus = wish.status;
    const now = this.nextIsoTimestamp();

    if (params.action === "hide") {
      wish.status = "hidden";
      wish.updated_at = now;
    } else if (params.action === "delete") {
      wish.status = "deleted";
      wish.deleted_at = now;
      wish.updated_at = now;
      wish.title = "[deleted]";
      wish.message = "[deleted]";
      wish.sender_nickname = "[deleted]";
      wish.sender_real_name = "[deleted]";
      wish.recipient_nickname = "[deleted]";
      wish.recipient_real_name = "[deleted]";
      wish.recipient_email = null;
      wish.recipient_consent_status = "declined";
    }

    for (const rep of openReports) {
      rep.status = "resolved";
      rep.resolution_action = params.action;
      rep.resolved_at = now;
    }

    await this.writeAuditLog({
      actorId: params.actorId,
      action: `report.${params.action}`,
      targetType: "wish",
      targetId: wish.id,
      metadata: {
        from_status: fromStatus,
        to_status: wish.status,
        resolved_count: openReports.length,
      },
    });

    return {
      result_code: "OK",
      status: wish.status,
      resolved_count: openReports.length,
    };
  }

  async writeAuditLog(params: {
    actorId: string;
    action: string;
    targetType: string;
    targetId?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    this.auditLogs.push({
      id: randomUUID(),
      actor_id: params.actorId,
      action: params.action,
      target_type: params.targetType,
      target_id: params.targetId ?? null,
      metadata: params.metadata ?? {},
      created_at: this.nextIsoTimestamp(),
    });
  }

  async checkRateLimit(params: {
    bucketKey: string;
    windowSeconds: number;
    maxRequests: number;
  }): Promise<RateLimitResult> {
    const nowMs = Date.now();
    const entry = this.rateLimits.get(params.bucketKey);

    if (!entry || entry.expiresAtMs <= nowMs) {
      this.rateLimits.set(params.bucketKey, {
        count: 1,
        expiresAtMs: nowMs + params.windowSeconds * 1000,
      });
      return {
        allowed: 1 <= params.maxRequests,
        current_count: 1,
        retry_after_seconds: params.windowSeconds,
      };
    }

    entry.count += 1;
    const retryAfter = Math.max(
      1,
      Math.ceil((entry.expiresAtMs - nowMs) / 1000),
    );
    return {
      allowed: entry.count <= params.maxRequests,
      current_count: entry.count,
      retry_after_seconds: retryAfter,
    };
  }
}
