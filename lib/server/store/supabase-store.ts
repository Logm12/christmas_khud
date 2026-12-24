import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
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
import { getServerEnv } from "../env";
import {
  encodeCursor,
  normalizeCursorTimestamp,
  type KeysetCursor,
  type PublicWishSourceRow,
} from "../projection";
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
} from "./types";

function escapeLikeLiteral(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export class SupabaseBackendStore implements BackendStore {
  private serviceClient: SupabaseClient | null = null;

  private getServiceClient(): SupabaseClient {
    if (this.serviceClient) return this.serviceClient;
    const { supabaseUrl, supabaseServiceRoleKey } = getServerEnv();
    if (!supabaseUrl || !supabaseServiceRoleKey) {
      throw new Error(
        "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured.",
      );
    }
    this.serviceClient = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    return this.serviceClient;
  }

  private createEphemeralAuthClient(): SupabaseClient {
    const { supabaseUrl, supabaseAnonKey } = getServerEnv();
    if (!supabaseUrl || !supabaseAnonKey) {
      throw new Error("SUPABASE_URL and SUPABASE_ANON_KEY must be configured.");
    }
    return createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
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
    const db = this.getServiceClient();

    const { data: existing, error: lookupError } = await db
      .from("wishes")
      .select("id, status, idempotency_request_hash")
      .eq("idempotency_key", params.idempotency_key)
      .maybeSingle();

    if (lookupError) throw lookupError;

    if (existing) {
      if (existing.idempotency_request_hash === params.idempotency_request_hash) {
        return {
          outcome: "replayed",
          id: existing.id as string,
          status: existing.status as WishStatus,
        };
      }
      return { outcome: "idempotency_conflict" };
    }

    const { data: inserted, error: insertError } = await db
      .from("wishes")
      .insert({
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
        idempotency_key: params.idempotency_key,
        idempotency_request_hash: params.idempotency_request_hash,
      })
      .select("id, status")
      .single();

    if (insertError) {
      if (insertError.code === "23505") {
        const { data: raced, error: raceLookupErr } = await db
          .from("wishes")
          .select("id, status, idempotency_request_hash")
          .eq("idempotency_key", params.idempotency_key)
          .maybeSingle();
        if (raceLookupErr) throw raceLookupErr;
        if (raced) {
          if (raced.idempotency_request_hash === params.idempotency_request_hash) {
            return {
              outcome: "replayed",
              id: raced.id as string,
              status: raced.status as WishStatus,
            };
          }
          return { outcome: "idempotency_conflict" };
        }
      }
      throw insertError;
    }

    return {
      outcome: "created",
      id: inserted.id as string,
      status: inserted.status as WishStatus,
    };
  }

  async listApprovedWishes(params: {
    limit: number;
    cursor?: KeysetCursor;
    includeRealNames: boolean;
  }): Promise<{ rows: PublicWishSourceRow[]; hasMore: boolean }> {
    const db = this.getServiceClient();

    // Defense-in-depth:
    // - NEVER select recipient_email on public wall queries.
    // - Before reveal_at, do not even fetch sender_real_name / recipient_real_name from DB.
    const selectColumns = params.includeRealNames
      ? "id, title, message, sender_nickname, recipient_nickname, sender_real_name, recipient_real_name, sender_consent_reveal, recipient_consent_status, status, like_count, published_at"
      : "id, title, message, sender_nickname, recipient_nickname, sender_consent_reveal, recipient_consent_status, status, like_count, published_at";

    let query = db
      .from("wishes")
      .select(selectColumns)
      .eq("status", "approved")
      .not("published_at", "is", null)
      .order("published_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(params.limit + 1);

    if (params.cursor) {
      const ts = normalizeCursorTimestamp(params.cursor.ts);
      query = query.or(
        `published_at.lt."${ts}",and(published_at.eq."${ts}",id.lt."${params.cursor.id}")`,
      );
    }

    const { data, error } = await query;
    if (error) throw error;

    const rawRows = (data ?? []) as unknown as Array<Record<string, unknown>>;
    const hasMore = rawRows.length > params.limit;
    const sliced = hasMore ? rawRows.slice(0, params.limit) : rawRows;

    const rows: PublicWishSourceRow[] = sliced.map((row) => ({
      id: row.id as string,
      title: row.title as string,
      message: row.message as string,
      sender_nickname: row.sender_nickname as string,
      recipient_nickname: row.recipient_nickname as string,
      sender_real_name: params.includeRealNames
        ? ((row.sender_real_name as string | null) ?? null)
        : null,
      recipient_real_name: params.includeRealNames
        ? ((row.recipient_real_name as string | null) ?? null)
        : null,
      sender_consent_reveal: Boolean(row.sender_consent_reveal),
      recipient_consent_status:
        row.recipient_consent_status as RecipientConsentStatus,
      status: row.status as WishStatus,
      like_count: Number(row.like_count ?? 0),
      published_at: row.published_at as string,
    }));

    return { rows, hasMore };
  }

  async getLikedWishIds(
    visitorHash: string,
    wishIds: string[],
  ): Promise<Set<string>> {
    if (wishIds.length === 0) return new Set();
    const db = this.getServiceClient();
    const { data, error } = await db
      .from("likes")
      .select("wish_id")
      .eq("visitor_hash", visitorHash)
      .in("wish_id", wishIds);

    if (error) throw error;
    return new Set((data ?? []).map((row) => row.wish_id as string));
  }

  async putLike(
    wishId: string,
    visitorHash: string,
  ): Promise<LikeMutationResult> {
    const db = this.getServiceClient();
    const { data, error } = await db.rpc("rpc_put_like", {
      p_wish_id: wishId,
      p_visitor_hash: visitorHash,
    });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    return {
      found: Boolean(row?.found),
      liked: Boolean(row?.liked),
      like_count: Number(row?.like_count ?? 0),
    };
  }

  async deleteLike(
    wishId: string,
    visitorHash: string,
  ): Promise<LikeMutationResult> {
    const db = this.getServiceClient();
    const { data, error } = await db.rpc("rpc_delete_like", {
      p_wish_id: wishId,
      p_visitor_hash: visitorHash,
    });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    return {
      found: Boolean(row?.found),
      liked: Boolean(row?.liked),
      like_count: Number(row?.like_count ?? 0),
    };
  }

  async createReport(params: {
    wish_id: string;
    reason: ReportReason;
    details: string | null;
    reporter_hash: string;
    idempotency_key: string;
    idempotency_request_hash: string;
  }): Promise<CreateReportStoreResult> {
    const db = this.getServiceClient();

    const { data: existingByKey, error: keyErr } = await db
      .from("reports")
      .select("id, wish_id, idempotency_request_hash")
      .eq("idempotency_key", params.idempotency_key)
      .maybeSingle();

    if (keyErr) throw keyErr;
    if (existingByKey) {
      if (
        existingByKey.wish_id === params.wish_id &&
        existingByKey.idempotency_request_hash ===
          params.idempotency_request_hash
      ) {
        return { outcome: "replayed" };
      }
      return { outcome: "idempotency_conflict" };
    }

    const { data: wish, error: wishErr } = await db
      .from("wishes")
      .select("id, status")
      .eq("id", params.wish_id)
      .maybeSingle();
    if (wishErr) throw wishErr;
    if (!wish || wish.status !== "approved") {
      return { outcome: "wish_not_found" };
    }

    const { error: insertErr } = await db.from("reports").insert({
      wish_id: params.wish_id,
      reason: params.reason,
      details: params.details,
      reporter_hash: params.reporter_hash,
      idempotency_key: params.idempotency_key,
      idempotency_request_hash: params.idempotency_request_hash,
      status: "open",
    });

    if (insertErr) {
      if (insertErr.code === "23505") {
        const { data: racedKey } = await db
          .from("reports")
          .select("wish_id, idempotency_request_hash")
          .eq("idempotency_key", params.idempotency_key)
          .maybeSingle();

        if (racedKey) {
          if (
            racedKey.wish_id === params.wish_id &&
            racedKey.idempotency_request_hash ===
              params.idempotency_request_hash
          ) {
            return { outcome: "replayed" };
          }
          return { outcome: "idempotency_conflict" };
        }
        return { outcome: "duplicate_open_report" };
      }
      throw insertErr;
    }

    return { outcome: "created" };
  }

  async findAdminByIdentifier(
    usernameOrEmail: string,
  ): Promise<AdminAllowlistRecord | null> {
    const db = this.getServiceClient();
    const target = usernameOrEmail.trim().toLowerCase();
    const escaped = escapeLikeLiteral(target);

    const primaryCol = target.includes("@") ? "email" : "username";
    const secondaryCol = primaryCol === "email" ? "username" : "email";

    for (const col of [primaryCol, secondaryCol]) {
      const { data, error } = await db
        .from("admin_allowlist")
        .select("id, auth_user_id, username, email, role, is_active")
        .ilike(col, escaped)
        .limit(5);

      if (error) throw error;
      const match = (data ?? []).find(
        (row) => String(row[col as "email" | "username"]).toLowerCase() === target,
      );
      if (match) {
        return match as AdminAllowlistRecord;
      }
    }

    return null;
  }

  async findAdminByAuthUser(params: {
    authUserId: string;
    email?: string;
  }): Promise<AdminAllowlistRecord | null> {
    const db = this.getServiceClient();

    const { data: byId, error: byIdErr } = await db
      .from("admin_allowlist")
      .select("id, auth_user_id, username, email, role, is_active")
      .eq("auth_user_id", params.authUserId)
      .maybeSingle();

    if (byIdErr) throw byIdErr;
    if (byId) return byId as AdminAllowlistRecord;

    if (params.email) {
      const targetEmail = params.email.trim().toLowerCase();
      const { data: byEmail, error: byEmailErr } = await db
        .from("admin_allowlist")
        .select("id, auth_user_id, username, email, role, is_active")
        .ilike("email", escapeLikeLiteral(targetEmail))
        .limit(5);

      if (byEmailErr) throw byEmailErr;
      const match = (byEmail ?? []).find(
        (row) => String(row.email).toLowerCase() === targetEmail,
      );
      if (match) {
        if (!match.auth_user_id) {
          await db
            .from("admin_allowlist")
            .update({ auth_user_id: params.authUserId })
            .eq("id", match.id);
        }
        return {
          ...(match as AdminAllowlistRecord),
          auth_user_id: params.authUserId,
        };
      }
    }

    return null;
  }

  async signInAdminWithPassword(
    email: string,
    password: string,
  ): Promise<AdminAuthSignInResult> {
    const authClient = this.createEphemeralAuthClient();
    const { data, error } = await authClient.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.session || !data.user) {
      return { ok: false };
    }

    return {
      ok: true,
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token ?? null,
      authUserId: data.user.id,
      email: data.user.email ?? email,
    };
  }

  async verifyAdminAccessToken(
    accessToken: string,
  ): Promise<AdminAuthVerifyResult> {
    const db = this.getServiceClient();
    const { data, error } = await db.auth.getUser(accessToken);
    if (error || !data.user) {
      return { valid: false };
    }
    return {
      valid: true,
      authUserId: data.user.id,
      email: data.user.email ?? undefined,
    };
  }

  async refreshAdminSession(
    refreshToken: string,
  ): Promise<AdminAuthSignInResult> {
    try {
      const authClient = this.createEphemeralAuthClient();
      const { data, error } = await authClient.auth.refreshSession({
        refresh_token: refreshToken,
      });
      if (error || !data.session || !data.user) {
        return { ok: false };
      }
      return {
        ok: true,
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token ?? refreshToken,
        authUserId: data.user.id,
        email: data.user.email ?? undefined,
      };
    } catch {
      return { ok: false };
    }
  }

  async signOutAdminToken(accessToken: string): Promise<void> {
    try {
      const db = this.getServiceClient();
      await db.auth.admin.signOut(accessToken, "local");
    } catch {
      // Best-effort revocation; cookie clearing still terminates client session
    }
  }

  async listAdminWishes(params: {
    status: WishStatus;
    limit: number;
    cursor?: KeysetCursor;
  }): Promise<{ items: AdminWishItem[]; nextCursor: string | null }> {
    const db = this.getServiceClient();

    // Selects `has_recipient_email` boolean only — NEVER exposes raw recipient_email
    let query = db
      .from("wishes")
      .select(
        "id, title, message, sender_nickname, sender_real_name, recipient_nickname, recipient_real_name, has_recipient_email, sender_consent_reveal, recipient_consent_status, status, like_count, created_at, published_at",
      )
      .eq("status", params.status)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(params.limit + 1);

    if (params.cursor) {
      const ts = normalizeCursorTimestamp(params.cursor.ts);
      query = query.or(
        `created_at.lt."${ts}",and(created_at.eq."${ts}",id.lt."${params.cursor.id}")`,
      );
    }

    const { data, error } = await query;
    if (error) throw error;

    const rows = data ?? [];
    const hasMore = rows.length > params.limit;
    const sliced = hasMore ? rows.slice(0, params.limit) : rows;

    const wishIds = sliced.map((row) => row.id as string);
    const reportCounts = new Map<string, number>();

    if (wishIds.length > 0) {
      const { data: openReports, error: repErr } = await db
        .from("reports")
        .select("wish_id")
        .eq("status", "open")
        .in("wish_id", wishIds);
      if (repErr) throw repErr;
      for (const rep of openReports ?? []) {
        const wid = rep.wish_id as string;
        reportCounts.set(wid, (reportCounts.get(wid) ?? 0) + 1);
      }
    }

    const items: AdminWishItem[] = sliced.map((row) => ({
      id: toWishId(row.id as string),
      title: row.title as string,
      message: row.message as string,
      sender_nickname: row.sender_nickname as string,
      sender_real_name: row.sender_real_name as string,
      recipient_nickname: row.recipient_nickname as string,
      recipient_real_name: row.recipient_real_name as string,
      has_recipient_email: Boolean(row.has_recipient_email),
      sender_consent_reveal: Boolean(row.sender_consent_reveal),
      recipient_consent_status:
        row.recipient_consent_status as RecipientConsentStatus,
      status: row.status as WishStatus,
      like_count: Number(row.like_count ?? 0),
      open_report_count: reportCounts.get(row.id as string) ?? 0,
      created_at: row.created_at as string,
      published_at: (row.published_at as string | null) ?? null,
    }));

    const last = items[items.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor({ ts: last.created_at, id: last.id })
        : null;

    return { items, nextCursor };
  }

  async moderateWish(params: {
    wishId: string;
    action: AdminWishModerationAction;
    actorId: string;
  }): Promise<ModerateWishResult> {
    const db = this.getServiceClient();
    const { data, error } = await db.rpc("rpc_moderate_wish", {
      p_wish_id: params.wishId,
      p_action: params.action,
      p_actor_id: params.actorId,
    });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    return {
      result_code: (row?.result_code ?? "CONFLICT") as
        | "OK"
        | "NOT_FOUND"
        | "CONFLICT",
      new_status: (row?.new_status as WishStatus | null) ?? null,
    };
  }

  async bulkModeratePendingWishes(params: {
    action: AdminWishBulkModerationAction;
    actorId: string;
  }): Promise<BulkModerateWishesResult> {
    const db = this.getServiceClient();
    const nextStatus = params.action === "approve" ? "approved" : "rejected";
    const updatePayload =
      params.action === "approve"
        ? { status: "approved", published_at: new Date().toISOString() }
        : { status: "rejected" };

    const { data, error } = await db
      .from("wishes")
      .update(updatePayload)
      .eq("status", "pending")
      .select("id");

    if (error) throw error;

    const updatedIds = (data ?? []).map((row) => row.id as string);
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
    const db = this.getServiceClient();
    const { data, error } = await db
      .from("wishes")
      .select(
        "id, title, sender_nickname, recipient_nickname, recipient_email, status, recipient_consent_status",
      )
      .eq("id", wishId)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    return {
      id: data.id as string,
      title: data.title as string,
      sender_nickname: data.sender_nickname as string,
      recipient_nickname: data.recipient_nickname as string,
      recipient_email: (data.recipient_email as string | null) ?? null,
      status: data.status as WishStatus,
      recipient_consent_status:
        data.recipient_consent_status as RecipientConsentStatus,
    };
  }

  async listPendingConsentEmailTargets(): Promise<WishConsentEmailTarget[]> {
    const db = this.getServiceClient();
    const { data, error } = await db
      .from("wishes")
      .select(
        "id, title, sender_nickname, recipient_nickname, recipient_email, status, recipient_consent_status",
      )
      .eq("status", "approved")
      .eq("recipient_consent_status", "pending")
      .not("recipient_email", "is", null)
      .order("published_at", { ascending: false });

    if (error) throw error;

    const results: WishConsentEmailTarget[] = [];
    for (const row of data ?? []) {
      const email = ((row.recipient_email as string | null) ?? "").trim();
      if (!email) continue;
      results.push({
        id: row.id as string,
        title: row.title as string,
        sender_nickname: row.sender_nickname as string,
        recipient_nickname: row.recipient_nickname as string,
        recipient_email: email,
        status: row.status as WishStatus,
        recipient_consent_status:
          row.recipient_consent_status as RecipientConsentStatus,
      });
    }
    return results;
  }

  async listRevealEmailTargets(): Promise<WishRevealEmailTarget[]> {
    const db = this.getServiceClient();
    const { data, error } = await db
      .from("wishes")
      .select(
        "id, title, message, sender_nickname, sender_real_name, sender_consent_reveal, recipient_nickname, recipient_email, recipient_consent_status",
      )
      .eq("status", "approved")
      .not("recipient_email", "is", null)
      .order("published_at", { ascending: false });

    if (error) throw error;

    const results: WishRevealEmailTarget[] = [];
    for (const row of data ?? []) {
      const email = ((row.recipient_email as string | null) ?? "").trim();
      if (!email) continue;
      results.push({
        id: row.id as string,
        title: row.title as string,
        message: row.message as string,
        sender_nickname: row.sender_nickname as string,
        sender_real_name: (row.sender_real_name as string | null) ?? null,
        sender_consent_reveal: Boolean(row.sender_consent_reveal),
        recipient_nickname: row.recipient_nickname as string,
        recipient_email: email,
        recipient_consent_status:
          row.recipient_consent_status as RecipientConsentStatus,
      });
    }
    return results;
  }

  async createRecipientConsentToken(params: {
    wishId: string;
    tokenHash: string;
    expiresAt: string;
  }): Promise<void> {
    const db = this.getServiceClient();
    const { error } = await db.from("recipient_consent_tokens").insert({
      wish_id: params.wishId,
      token_hash: params.tokenHash,
      expires_at: params.expiresAt,
    });
    if (error) throw error;
  }

  async lookupRecipientConsentToken(
    tokenHash: string,
  ): Promise<RecipientConsentLookupResult> {
    const db = this.getServiceClient();
    const { data: tok, error: tokErr } = await db
      .from("recipient_consent_tokens")
      .select("wish_id, expires_at, used_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (tokErr) throw tokErr;
    if (!tok) return { found: false };

    const { data: wish, error: wishErr } = await db
      .from("wishes")
      .select(
        "title, sender_nickname, recipient_nickname, status, recipient_consent_status",
      )
      .eq("id", tok.wish_id)
      .maybeSingle();

    if (wishErr) throw wishErr;
    if (!wish || wish.status === "deleted") {
      return { found: false };
    }

    const consentStatus =
      wish.recipient_consent_status as RecipientConsentStatus;
    let status: RecipientConsentLookupStatus;
    if (consentStatus === "verified" || consentStatus === "declined") {
      status = consentStatus;
    } else if (tok.used_at) {
      status = "expired";
    } else if (Date.parse(tok.expires_at as string) < Date.now()) {
      status = "expired";
    } else if (consentStatus === "pending") {
      status = "pending";
    } else {
      status = "expired";
    }

    return {
      found: true,
      status,
      wish_title: wish.title as string,
      sender_nickname: wish.sender_nickname as string,
      recipient_nickname: wish.recipient_nickname as string,
    };
  }

  async respondRecipientConsent(params: {
    tokenHash: string;
    decision: "verified" | "declined";
  }): Promise<RecipientConsentRespondResult> {
    const db = this.getServiceClient();
    const { data, error } = await db.rpc("rpc_respond_recipient_consent", {
      p_token_hash: params.tokenHash,
      p_decision: params.decision,
    });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    return {
      result_code: (row?.result_code ??
        "NOT_FOUND") as RecipientConsentRespondResult["result_code"],
      consent_status:
        (row?.consent_status as RecipientConsentStatus | null) ?? null,
      wish_id: (row?.wish_id as string | null) ?? null,
    };
  }

  async listOpenReportedWishes(params: {
    limit: number;
    cursor?: KeysetCursor;
  }): Promise<{ items: AdminReportGroup[]; nextCursor: string | null }> {
    const db = this.getServiceClient();

    const { data: pageGroupRows, error: rpcErr } = await db.rpc(
      "rpc_list_open_reported_wishes",
      {
        p_limit: params.limit + 1,
        p_cursor_ts: params.cursor
          ? normalizeCursorTimestamp(params.cursor.ts)
          : null,
        p_cursor_wish_id: params.cursor?.id ?? null,
      },
    );

    if (rpcErr) throw rpcErr;

    const rawGroups = (pageGroupRows ?? []) as Array<{
      wish_id: string;
      latest_reported_at: string;
      open_report_count: number;
    }>;
    if (rawGroups.length === 0) {
      return { items: [], nextCursor: null };
    }

    const hasMore = rawGroups.length > params.limit;
    const pageEntries = hasMore ? rawGroups.slice(0, params.limit) : rawGroups;
    const pageWishIds = pageEntries.map((entry) => entry.wish_id);

    // Fetch open reports & wishes strictly for this page's bounded wish IDs (NEVER select reporter_hash)
    const [reportsRes, wishesRes] = await Promise.all([
      db
        .from("reports")
        .select("id, wish_id, reason, details, status, created_at, resolved_at")
        .eq("status", "open")
        .in("wish_id", pageWishIds)
        .order("created_at", { ascending: false }),
      db
        .from("wishes")
        .select(
          "id, title, message, sender_nickname, sender_real_name, recipient_nickname, recipient_real_name, has_recipient_email, sender_consent_reveal, recipient_consent_status, status, like_count, created_at, published_at",
        )
        .in("id", pageWishIds),
    ]);

    if (reportsRes.error) throw reportsRes.error;
    if (wishesRes.error) throw wishesRes.error;

    const reportsByWish = new Map<string, AdminReportItem[]>();
    for (const rep of reportsRes.data ?? []) {
      const wishId = rep.wish_id as string;
      const list = reportsByWish.get(wishId) ?? [];
      list.push({
        id: toReportId(rep.id as string),
        wish_id: toWishId(wishId),
        reason: rep.reason as ReportReason,
        details: (rep.details as string | null) ?? null,
        status: rep.status as "open" | "resolved",
        created_at: rep.created_at as string,
        resolved_at: (rep.resolved_at as string | null) ?? null,
      });
      reportsByWish.set(wishId, list);
    }

    const wishMap = new Map(
      (wishesRes.data ?? []).map((w) => [w.id as string, w]),
    );

    const items: AdminReportGroup[] = [];
    let lastTs = "";
    let lastId = "";

    for (const entry of pageEntries) {
      const row = wishMap.get(entry.wish_id);
      if (!row) continue;
      const reports = reportsByWish.get(entry.wish_id) ?? [];
      items.push({
        wish: {
          id: toWishId(row.id as string),
          title: row.title as string,
          message: row.message as string,
          sender_nickname: row.sender_nickname as string,
          sender_real_name: row.sender_real_name as string,
          recipient_nickname: row.recipient_nickname as string,
          recipient_real_name: row.recipient_real_name as string,
          has_recipient_email: Boolean(row.has_recipient_email),
          sender_consent_reveal: Boolean(row.sender_consent_reveal),
          recipient_consent_status:
            row.recipient_consent_status as RecipientConsentStatus,
          status: row.status as WishStatus,
          like_count: Number(row.like_count ?? 0),
          open_report_count: reports.length,
          created_at: row.created_at as string,
          published_at: (row.published_at as string | null) ?? null,
        },
        reports,
      });
      lastTs = entry.latest_reported_at;
      lastId = entry.wish_id;
    }

    const nextCursor =
      hasMore && lastId ? encodeCursor({ ts: lastTs, id: lastId }) : null;

    return { items, nextCursor };
  }

  async resolveWishReports(params: {
    wishId: string;
    action: AdminReportModerationAction;
    actorId: string;
  }): Promise<ResolveReportsResult> {
    const db = this.getServiceClient();
    const { data, error } = await db.rpc("rpc_resolve_wish_reports", {
      p_wish_id: params.wishId,
      p_action: params.action,
      p_actor_id: params.actorId,
    });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    return {
      result_code: (row?.result_code ?? "CONFLICT") as
        | "OK"
        | "NOT_FOUND"
        | "CONFLICT",
      status: (row?.wish_status as WishStatus | null) ?? null,
      resolved_count: Number(row?.resolved_count ?? 0),
    };
  }

  async writeAuditLog(params: {
    actorId: string;
    action: string;
    targetType: string;
    targetId?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    const db = this.getServiceClient();
    const { error } = await db.from("audit_logs").insert({
      actor_id: params.actorId,
      action: params.action,
      target_type: params.targetType,
      target_id: params.targetId ?? null,
      metadata: params.metadata ?? {},
    });
    if (error) {
      console.error("[AUDIT_LOG_ERROR]", error.code ?? "UNKNOWN");
    }
  }

  async checkRateLimit(params: {
    bucketKey: string;
    windowSeconds: number;
    maxRequests: number;
  }): Promise<RateLimitResult> {
    const db = this.getServiceClient();
    const { data, error } = await db.rpc("rpc_check_rate_limit", {
      p_bucket_key: params.bucketKey,
      p_window_seconds: params.windowSeconds,
      p_max_requests: params.maxRequests,
    });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    return {
      allowed: Boolean(row?.allowed),
      current_count: Number(row?.current_count ?? 0),
      retry_after_seconds: Number(row?.retry_after_seconds ?? 1),
    };
  }
}
