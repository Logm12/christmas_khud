import "server-only";
import crypto from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  CHALLENGE_LIMITS,
  canTransitionSubmissionStatus,
  isValidMissionSet,
  normalizeMssv,
  type AdminReviewEvent,
  type AdminSubmissionDetail,
  type AdminSubmissionListItem,
  type AdminSubmissionListResponse,
  type AdminSubmissionReviewRequest,
  type ChallengeCompletionRecord,
  type ChallengeDraftState,
  type ElectiveMissionId,
  type EvidenceFileSummary,
  type EvidenceMimeType,
  type IdentityVerificationStatus,
  type MissionId,
  type ProofStrength,
  type RetentionDryRunResponse,
  type SubmissionStatus,
  type SubmitChallengeRequest,
  type SubmitChallengeResponse,
} from "@/shared/contracts";
import {
  generateReceiptCode,
  generateRecoverySecret,
  hashRecoverySecret,
} from "./challenge-session";
import { getServerEnv } from "./env";
import { ServerApiError } from "./errors";
import { deletePrivateEvidenceObject } from "./evidence-storage";

export interface StoredEvidenceFileRow {
  id: string;
  draft_id: string;
  submission_id: string | null;
  mission: MissionId;
  object_key: string;
  mime_type: EvidenceMimeType;
  byte_size: number;
  width: number;
  height: number;
  sha256: string;
  is_active: boolean;
  uploaded_at: string;
}

export interface ChallengeStore {
  getOrCreateDraft(ownerTokenHash: string): Promise<ChallengeDraftState>;
  getDraftByOwner(ownerTokenHash: string): Promise<ChallengeDraftState | null>;
  updateSelectedElective(
    ownerTokenHash: string,
    elective: ElectiveMissionId,
  ): Promise<ChallengeDraftState>;
  upsertCompletion(params: {
    ownerTokenHash: string;
    mission: MissionId;
    actionRef: string;
    proofStrength: ProofStrength;
    shortAnswer: string | null;
  }): Promise<{ draft: ChallengeDraftState; completion: ChallengeCompletionRecord }>;
  recordEvidenceFile(params: {
    ownerTokenHash: string;
    mission: MissionId;
    objectKey: string;
    mimeType: EvidenceMimeType;
    byteSize: number;
    width: number;
    height: number;
    sha256: string;
  }): Promise<EvidenceFileSummary>;
  deleteDraftEvidenceFile(
    ownerTokenHash: string,
    fileId: string,
  ): Promise<{ deleted: boolean; objectKey: string | null }>;
  getEvidenceFileById(fileId: string): Promise<{
    file: StoredEvidenceFileRow;
    ownerTokenHash: string;
  } | null>;
  isEvidenceObjectReferenced(objectKey: string): Promise<boolean>;
  submitOrResubmit(params: {
    ownerTokenHash: string;
    idempotencyKey: string;
    requestHash: string;
    input: SubmitChallengeRequest;
  }): Promise<
    | { outcome: "created" | "replayed" | "resubmitted"; data: SubmitChallengeResponse }
    | { outcome: "conflict"; message: string }
    | { outcome: "incomplete"; message: string }
  >;
  recoverOwnership(params: {
    receiptCode: string;
    recoverySecret: string;
    newOwnerTokenHash: string;
  }): Promise<ChallengeDraftState | null>;
  listAdminSubmissions(params: {
    status?: string;
    search?: string;
    duplicatesOnly?: boolean;
    page: number;
    pageSize: number;
  }): Promise<AdminSubmissionListResponse>;
  getAdminSubmissionDetail(
    submissionId: string,
  ): Promise<AdminSubmissionDetail | null>;
  reviewSubmission(params: {
    submissionId: string;
    actorId: string;
    input: AdminSubmissionReviewRequest;
  }): Promise<
    | { outcome: "ok"; detail: AdminSubmissionDetail }
    | { outcome: "not_found" }
    | { outcome: "conflict"; message: string }
    | { outcome: "validation_error"; message: string }
  >;
  getExportRows(params: {
    status?: string;
    verifiedOnly: boolean;
  }): Promise<AdminSubmissionListItem[]>;
  runRetentionDryRun(retentionDays: number): Promise<RetentionDryRunResponse>;
}

interface MemDraft {
  id: string;
  event_key: string;
  owner_token_hash: string;
  selected_elective: ElectiveMissionId;
  updated_at: string;
}

interface MemSubmission {
  id: string;
  draft_id: string;
  event_key: string;
  receipt_code: string;
  recovery_secret_hash: string;
  full_name: string;
  mssv: string;
  normalized_mssv: string;
  class_name: string;
  selected_elective: ElectiveMissionId;
  m02_answer: string;
  m04_reason: string | null;
  consent_accepted: true;
  policy_version: string;
  status: Exclude<SubmissionStatus, "DRAFT">;
  identity_verification: IdentityVerificationStatus;
  version: number;
  review_note: string | null;
  revision_slots: MissionId[];
  idempotency_key: string;
  idempotency_request_hash: string;
  submitted_at: string;
  reviewed_at: string | null;
  updated_at: string;
}

function toEvidenceSummary(row: StoredEvidenceFileRow): EvidenceFileSummary {
  return {
    id: row.id,
    mission: row.mission,
    mime_type: row.mime_type,
    byte_size: row.byte_size,
    width: row.width,
    height: row.height,
    sha256: row.sha256,
    uploaded_at: row.uploaded_at,
    preview_url: `/api/challenge/evidence/${row.id}`,
  };
}

export class InMemoryChallengeStore implements ChallengeStore {
  private drafts = new Map<string, MemDraft>();
  private ownerToDraftId = new Map<string, string>();
  private completions = new Map<string, Map<MissionId, ChallengeCompletionRecord>>();
  private files = new Map<string, StoredEvidenceFileRow>();
  private submissions = new Map<string, MemSubmission>();
  private reviewEvents = new Map<string, AdminReviewEvent[]>();
  private idempotencyIndex = new Map<
    string,
    { requestHash: string; response: SubmitChallengeResponse }
  >();

  private buildDraftState(draft: MemDraft): ChallengeDraftState {
    const compMap = this.completions.get(draft.id);
    const completions: Partial<Record<MissionId, ChallengeCompletionRecord>> = {};
    if (compMap) {
      for (const [m, rec] of compMap.entries()) {
        completions[m] = rec;
      }
    }

    const evidence_files: Partial<Record<MissionId, EvidenceFileSummary>> = {};
    for (const f of this.files.values()) {
      if (f.draft_id === draft.id && f.is_active) {
        evidence_files[f.mission] = toEvidenceSummary(f);
      }
    }

    const sub = Array.from(this.submissions.values()).find(
      (s) => s.draft_id === draft.id,
    );

    return {
      draft_id: draft.id,
      event_key: draft.event_key,
      selected_elective: draft.selected_elective,
      completions,
      evidence_files,
      submission_id: sub?.id ?? null,
      receipt_code: sub?.receipt_code ?? null,
      status: sub?.status ?? "DRAFT",
      version: sub?.version ?? 0,
      review_note: sub?.review_note ?? null,
      revision_slots: sub?.revision_slots ?? [],
      identity_verification: sub?.identity_verification ?? "self_reported",
      student_profile: sub
        ? {
            full_name: sub.full_name,
            mssv: sub.mssv,
            class_name: sub.class_name,
            consent_accepted: sub.consent_accepted,
          }
        : null,
      updated_at: draft.updated_at,
    };
  }

  async getOrCreateDraft(ownerTokenHash: string): Promise<ChallengeDraftState> {
    const existingId = this.ownerToDraftId.get(ownerTokenHash);
    if (existingId) {
      const existing = this.drafts.get(existingId);
      if (existing) return this.buildDraftState(existing);
    }

    const now = new Date().toISOString();
    const draft: MemDraft = {
      id: crypto.randomUUID(),
      event_key: CHALLENGE_LIMITS.defaultEventKey,
      owner_token_hash: ownerTokenHash,
      selected_elective: "M04",
      updated_at: now,
    };
    this.drafts.set(draft.id, draft);
    this.ownerToDraftId.set(ownerTokenHash, draft.id);
    return this.buildDraftState(draft);
  }

  async getDraftByOwner(
    ownerTokenHash: string,
  ): Promise<ChallengeDraftState | null> {
    const id = this.ownerToDraftId.get(ownerTokenHash);
    if (!id) return null;
    const draft = this.drafts.get(id);
    return draft ? this.buildDraftState(draft) : null;
  }

  async updateSelectedElective(
    ownerTokenHash: string,
    elective: ElectiveMissionId,
  ): Promise<ChallengeDraftState> {
    const state = await this.getOrCreateDraft(ownerTokenHash);
    const draft = this.drafts.get(state.draft_id)!;
    draft.selected_elective = elective;
    draft.updated_at = new Date().toISOString();
    return this.buildDraftState(draft);
  }

  async upsertCompletion(params: {
    ownerTokenHash: string;
    mission: MissionId;
    actionRef: string;
    proofStrength: ProofStrength;
    shortAnswer: string | null;
  }): Promise<{
    draft: ChallengeDraftState;
    completion: ChallengeCompletionRecord;
  }> {
    const state = await this.getOrCreateDraft(params.ownerTokenHash);
    const draft = this.drafts.get(state.draft_id)!;
    let compMap = this.completions.get(draft.id);
    if (!compMap) {
      compMap = new Map();
      this.completions.set(draft.id, compMap);
    }
    const completion: ChallengeCompletionRecord = {
      mission: params.mission,
      action_ref: params.actionRef,
      proof_strength: params.proofStrength,
      short_answer: params.shortAnswer,
      completed_at: new Date().toISOString(),
    };
    compMap.set(params.mission, completion);
    draft.updated_at = new Date().toISOString();
    return { draft: this.buildDraftState(draft), completion };
  }

  async recordEvidenceFile(params: {
    ownerTokenHash: string;
    mission: MissionId;
    objectKey: string;
    mimeType: EvidenceMimeType;
    byteSize: number;
    width: number;
    height: number;
    sha256: string;
  }): Promise<EvidenceFileSummary> {
    const state = await this.getOrCreateDraft(params.ownerTokenHash);
    const draft = this.drafts.get(state.draft_id)!;

    for (const existing of this.files.values()) {
      if (
        existing.draft_id === draft.id &&
        existing.mission === params.mission &&
        existing.is_active
      ) {
        existing.is_active = false;
      }
    }

    const row: StoredEvidenceFileRow = {
      id: crypto.randomUUID(),
      draft_id: draft.id,
      submission_id: state.submission_id,
      mission: params.mission,
      object_key: params.objectKey,
      mime_type: params.mimeType,
      byte_size: params.byteSize,
      width: params.width,
      height: params.height,
      sha256: params.sha256,
      is_active: true,
      uploaded_at: new Date().toISOString(),
    };
    this.files.set(row.id, row);
    draft.updated_at = new Date().toISOString();
    return toEvidenceSummary(row);
  }

  async deleteDraftEvidenceFile(
    ownerTokenHash: string,
    fileId: string,
  ): Promise<{ deleted: boolean; objectKey: string | null }> {
    const draftId = this.ownerToDraftId.get(ownerTokenHash);
    const file = this.files.get(fileId);
    if (!draftId || !file || file.draft_id !== draftId) {
      return { deleted: false, objectKey: null };
    }
    const sub = Array.from(this.submissions.values()).find(
      (s) => s.draft_id === draftId,
    );
    if (sub && sub.status !== "NEEDS_REVISION") {
      return { deleted: false, objectKey: null };
    }
    file.is_active = false;
    return { deleted: true, objectKey: file.object_key };
  }

  async getEvidenceFileById(fileId: string): Promise<{
    file: StoredEvidenceFileRow;
    ownerTokenHash: string;
  } | null> {
    const file = this.files.get(fileId);
    if (!file) return null;
    const draft = this.drafts.get(file.draft_id);
    if (!draft) return null;
    return { file, ownerTokenHash: draft.owner_token_hash };
  }

  async isEvidenceObjectReferenced(objectKey: string): Promise<boolean> {
    return Array.from(this.files.values()).some(
      (f) => f.object_key === objectKey,
    );
  }

  async submitOrResubmit(params: {
    ownerTokenHash: string;
    idempotencyKey: string;
    requestHash: string;
    input: SubmitChallengeRequest;
  }): Promise<
    | {
        outcome: "created" | "replayed" | "resubmitted";
        data: SubmitChallengeResponse;
      }
    | { outcome: "conflict"; message: string }
    | { outcome: "incomplete"; message: string }
  > {
    const idem = this.idempotencyIndex.get(params.idempotencyKey);
    if (idem) {
      if (idem.requestHash !== params.requestHash) {
        return {
          outcome: "conflict",
          message:
            "Idempotency-Key đã được dùng cho một yêu cầu nộp hồ sơ khác.",
        };
      }
      return { outcome: "replayed", data: idem.response };
    }

    const state = await this.getOrCreateDraft(params.ownerTokenHash);
    const requiredMissions: MissionId[] = [
      "M01",
      "M02",
      params.input.selected_elective,
    ];
    const activeFiles = requiredMissions
      .map((m) => state.evidence_files[m])
      .filter((f): f is EvidenceFileSummary => Boolean(f));

    if (
      activeFiles.length !== CHALLENGE_LIMITS.requiredProofCount ||
      !isValidMissionSet(
        activeFiles.map((f) => f.mission),
        params.input.selected_elective,
      )
    ) {
      return {
        outcome: "incomplete",
        message:
          "Vui lòng tải đủ 3 ảnh minh chứng hợp lệ (M01, M02 và M03 hoặc M04) trước khi nộp.",
      };
    }

    const existingSub = Array.from(this.submissions.values()).find(
      (s) => s.draft_id === state.draft_id,
    );
    const now = new Date().toISOString();
    const normMssv = normalizeMssv(params.input.mssv);

    if (existingSub) {
      if (existingSub.status !== "NEEDS_REVISION") {
        return {
          outcome: "conflict",
          message: "Hồ sơ đã nộp và hiện không ở trạng thái cho phép sửa lại.",
        };
      }

      const prevStatus = existingSub.status;
      existingSub.full_name = params.input.full_name.trim();
      existingSub.mssv = params.input.mssv.trim();
      existingSub.normalized_mssv = normMssv;
      existingSub.class_name = params.input.class_name.trim();
      existingSub.selected_elective = params.input.selected_elective;
      existingSub.m02_answer = params.input.m02_answer.trim();
      existingSub.m04_reason =
        params.input.selected_elective === "M04"
          ? (params.input.m04_reason?.trim() || null)
          : null;
      existingSub.status = "SUBMITTED";
      existingSub.revision_slots = [];
      existingSub.version += 1;
      existingSub.updated_at = now;
      existingSub.submitted_at = now;

      for (const f of this.files.values()) {
        if (f.draft_id === state.draft_id && f.is_active) {
          f.submission_id = existingSub.id;
        }
      }

      this.pushReviewEvent(existingSub.id, {
        actor_id: "student_resubmit",
        from_status: prevStatus,
        to_status: "SUBMITTED",
        note: "Sinh viên đã bổ sung và nộp lại hồ sơ.",
        identity_verified: existingSub.identity_verification === "verified_by_btc",
      });

      const response: SubmitChallengeResponse = {
        submission_id: existingSub.id,
        receipt_code: existingSub.receipt_code,
        status: existingSub.status,
        version: existingSub.version,
        submitted_at: existingSub.submitted_at,
      };
      this.idempotencyIndex.set(params.idempotencyKey, {
        requestHash: params.requestHash,
        response,
      });
      return { outcome: "resubmitted", data: response };
    }

    const secret = generateRecoverySecret();
    const sub: MemSubmission = {
      id: crypto.randomUUID(),
      draft_id: state.draft_id,
      event_key: state.event_key,
      receipt_code: generateReceiptCode(),
      recovery_secret_hash: secret.hash,
      full_name: params.input.full_name.trim(),
      mssv: params.input.mssv.trim(),
      normalized_mssv: normMssv,
      class_name: params.input.class_name.trim(),
      selected_elective: params.input.selected_elective,
      m02_answer: params.input.m02_answer.trim(),
      m04_reason:
        params.input.selected_elective === "M04"
          ? (params.input.m04_reason?.trim() || null)
          : null,
      consent_accepted: true,
      policy_version: CHALLENGE_LIMITS.defaultPolicyVersion,
      status: "SUBMITTED",
      identity_verification: "self_reported",
      version: 1,
      review_note: null,
      revision_slots: [],
      idempotency_key: params.idempotencyKey,
      idempotency_request_hash: params.requestHash,
      submitted_at: now,
      reviewed_at: null,
      updated_at: now,
    };
    this.submissions.set(sub.id, sub);

    for (const f of this.files.values()) {
      if (f.draft_id === state.draft_id && f.is_active) {
        f.submission_id = sub.id;
      }
    }

    const response: SubmitChallengeResponse = {
      submission_id: sub.id,
      receipt_code: sub.receipt_code,
      status: sub.status,
      version: sub.version,
      submitted_at: sub.submitted_at,
      recovery_secret: secret.plain,
    };
    this.idempotencyIndex.set(params.idempotencyKey, {
      requestHash: params.requestHash,
      response,
    });
    return { outcome: "created", data: response };
  }

  async recoverOwnership(params: {
    receiptCode: string;
    recoverySecret: string;
    newOwnerTokenHash: string;
  }): Promise<ChallengeDraftState | null> {
    const code = params.receiptCode.trim().toUpperCase();
    const secretHash = hashRecoverySecret(params.recoverySecret);
    const sub = Array.from(this.submissions.values()).find(
      (s) =>
        s.receipt_code.toUpperCase() === code &&
        s.recovery_secret_hash === secretHash,
    );
    if (!sub) return null;
    const draft = this.drafts.get(sub.draft_id);
    if (!draft) return null;
    this.ownerToDraftId.delete(draft.owner_token_hash);
    draft.owner_token_hash = params.newOwnerTokenHash;
    this.ownerToDraftId.set(params.newOwnerTokenHash, draft.id);
    return this.buildDraftState(draft);
  }

  private computeDuplicateMatches(sub: MemSubmission) {
    const matches: AdminSubmissionDetail["duplicate_matches"] = [];
    const ownActiveFiles = Array.from(this.files.values()).filter(
      (f) => f.draft_id === sub.draft_id && f.is_active,
    );
    const ownHashes = new Set(ownActiveFiles.map((f) => f.sha256));

    // Check reused hash within same submission
    if (ownHashes.size < ownActiveFiles.length) {
      matches.push({
        submission_id: sub.id,
        receipt_code: sub.receipt_code,
        reason: "REUSED_IMAGE_IN_SUBMISSION",
        status: sub.status,
      });
    }

    for (const other of this.submissions.values()) {
      if (other.id === sub.id) continue;
      if (
        other.event_key === sub.event_key &&
        other.normalized_mssv === sub.normalized_mssv
      ) {
        matches.push({
          submission_id: other.id,
          receipt_code: other.receipt_code,
          reason: "SAME_MSSV",
          status: other.status,
        });
      }
      const otherFiles = Array.from(this.files.values()).filter(
        (f) => f.draft_id === other.draft_id && f.is_active,
      );
      if (otherFiles.some((f) => ownHashes.has(f.sha256))) {
        matches.push({
          submission_id: other.id,
          receipt_code: other.receipt_code,
          reason: "SAME_IMAGE_HASH",
          status: other.status,
        });
      }
    }
    return matches;
  }

  private toListItem(sub: MemSubmission): AdminSubmissionListItem {
    const matches = this.computeDuplicateMatches(sub);
    const dupMssv = matches.filter((m) => m.reason === "SAME_MSSV").length;
    const dupHash = matches.filter(
      (m) =>
        m.reason === "SAME_IMAGE_HASH" ||
        m.reason === "REUSED_IMAGE_IN_SUBMISSION",
    ).length;

    return {
      id: sub.id,
      receipt_code: sub.receipt_code,
      event_key: sub.event_key,
      full_name: sub.full_name,
      mssv: sub.mssv,
      normalized_mssv: sub.normalized_mssv,
      class_name: sub.class_name,
      selected_elective: sub.selected_elective,
      status: sub.status,
      identity_verification: sub.identity_verification,
      version: sub.version,
      duplicate_mssv_count: dupMssv,
      duplicate_hash_count: dupHash,
      has_duplicate_flag: matches.length > 0,
      submitted_at: sub.submitted_at,
      reviewed_at: sub.reviewed_at,
    };
  }

  async listAdminSubmissions(params: {
    status?: string;
    search?: string;
    duplicatesOnly?: boolean;
    page: number;
    pageSize: number;
  }): Promise<AdminSubmissionListResponse> {
    let items = Array.from(this.submissions.values())
      .map((s) => this.toListItem(s))
      .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));

    if (params.status && params.status !== "ALL") {
      items = items.filter((i) => i.status === params.status);
    }
    if (params.search && params.search.trim()) {
      const q = params.search.trim().toLowerCase();
      items = items.filter(
        (i) =>
          i.mssv.toLowerCase().includes(q) ||
          i.full_name.toLowerCase().includes(q) ||
          i.class_name.toLowerCase().includes(q) ||
          i.receipt_code.toLowerCase().includes(q),
      );
    }
    if (params.duplicatesOnly) {
      items = items.filter((i) => i.has_duplicate_flag);
    }

    const total = items.length;
    const start = Math.max(0, (params.page - 1) * params.pageSize);
    const paged = items.slice(start, start + params.pageSize);

    return {
      items: paged,
      total,
      page: params.page,
      page_size: params.pageSize,
      has_more: start + paged.length < total,
    };
  }

  async getAdminSubmissionDetail(
    submissionId: string,
  ): Promise<AdminSubmissionDetail | null> {
    const sub = this.submissions.get(submissionId);
    if (!sub) return null;
    const base = this.toListItem(sub);
    const compMap = this.completions.get(sub.draft_id);
    const completions: Partial<Record<MissionId, ChallengeCompletionRecord>> = {};
    if (compMap) {
      for (const [m, rec] of compMap.entries()) {
        completions[m] = rec;
      }
    }
    const evidence_files = Array.from(this.files.values())
      .filter((f) => f.draft_id === sub.draft_id && f.is_active)
      .map(toEvidenceSummary);

    return {
      ...base,
      m02_answer: sub.m02_answer,
      m04_reason: sub.m04_reason,
      review_note: sub.review_note,
      revision_slots: sub.revision_slots,
      completions,
      evidence_files,
      duplicate_matches: this.computeDuplicateMatches(sub),
      review_events: this.reviewEvents.get(sub.id) ?? [],
    };
  }

  private pushReviewEvent(
    submissionId: string,
    event: Omit<AdminReviewEvent, "id" | "created_at">,
  ) {
    const list = this.reviewEvents.get(submissionId) ?? [];
    list.push({
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      ...event,
    });
    this.reviewEvents.set(submissionId, list);
  }

  async reviewSubmission(params: {
    submissionId: string;
    actorId: string;
    input: AdminSubmissionReviewRequest;
  }): Promise<
    | { outcome: "ok"; detail: AdminSubmissionDetail }
    | { outcome: "not_found" }
    | { outcome: "conflict"; message: string }
    | { outcome: "validation_error"; message: string }
  > {
    const sub = this.submissions.get(params.submissionId);
    if (!sub) return { outcome: "not_found" };

    if (sub.version !== params.input.version) {
      return {
        outcome: "conflict",
        message: "Hồ sơ đã được cập nhật bởi phiên khác. Vui lòng tải lại.",
      };
    }

    const targetStatus: Exclude<SubmissionStatus, "DRAFT"> =
      params.input.action === "APPROVE"
        ? "APPROVED"
        : params.input.action === "NEEDS_REVISION"
          ? "NEEDS_REVISION"
          : "REJECTED";

    if (!canTransitionSubmissionStatus(sub.status, targetStatus)) {
      return {
        outcome: "conflict",
        message: `Không thể chuyển trạng thái từ ${sub.status} sang ${targetStatus}.`,
      };
    }

    if (targetStatus === "APPROVED" && !params.input.identity_verified) {
      return {
        outcome: "validation_error",
        message:
          "Cần xác nhận đã đối chiếu danh tính/MSSV với danh sách sinh viên trước khi duyệt.",
      };
    }

    if (
      (targetStatus === "NEEDS_REVISION" || targetStatus === "REJECTED") &&
      (!params.input.note ||
        params.input.note.trim().length < CHALLENGE_LIMITS.reviewNoteMinChars)
    ) {
      return {
        outcome: "validation_error",
        message: "Vui lòng nhập ghi chú lý do (tối thiểu 5 ký tự).",
      };
    }

    if (targetStatus === "APPROVED") {
      const alreadyApproved = Array.from(this.submissions.values()).find(
        (other) =>
          other.id !== sub.id &&
          other.event_key === sub.event_key &&
          other.normalized_mssv === sub.normalized_mssv &&
          other.status === "APPROVED",
      );
      if (alreadyApproved) {
        return {
          outcome: "conflict",
          message:
            "MSSV này đã có một hồ sơ APPROVED trong cùng chiến dịch. Không thể duyệt trùng.",
        };
      }
    }

    const prevStatus = sub.status;
    const now = new Date().toISOString();
    sub.status = targetStatus;
    sub.version += 1;
    sub.reviewed_at = now;
    sub.updated_at = now;
    sub.review_note = params.input.note?.trim() ?? null;
    sub.revision_slots =
      targetStatus === "NEEDS_REVISION"
        ? (params.input.revision_slots ?? [])
        : [];
    if (targetStatus === "APPROVED" && params.input.identity_verified) {
      sub.identity_verification = "verified_by_btc";
    }

    this.pushReviewEvent(sub.id, {
      actor_id: params.actorId,
      from_status: prevStatus,
      to_status: targetStatus,
      note: sub.review_note,
      identity_verified: sub.identity_verification === "verified_by_btc",
    });

    const detail = await this.getAdminSubmissionDetail(sub.id);
    return { outcome: "ok", detail: detail! };
  }

  async getExportRows(params: {
    status?: string;
    verifiedOnly: boolean;
  }): Promise<AdminSubmissionListItem[]> {
    let items = Array.from(this.submissions.values()).map((s) =>
      this.toListItem(s),
    );
    if (params.status && params.status !== "ALL") {
      items = items.filter((i) => i.status === params.status);
    }
    if (params.verifiedOnly) {
      items = items.filter(
        (i) => i.identity_verification === "verified_by_btc",
      );
    }
    return items.sort((a, b) => a.submitted_at.localeCompare(b.submitted_at));
  }

  async runRetentionDryRun(
    retentionDays: number,
  ): Promise<RetentionDryRunResponse> {
    const cutoffMs = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
    const orphanFiles = Array.from(this.files.values()).filter(
      (f) => !f.is_active && Date.parse(f.uploaded_at) < cutoffMs,
    ).length;
    const expiredDrafts = Array.from(this.drafts.values()).filter((d) => {
      const hasSub = Array.from(this.submissions.values()).some(
        (s) => s.draft_id === d.id,
      );
      return !hasSub && Date.parse(d.updated_at) < cutoffMs;
    }).length;
    const eligibleSubs = Array.from(this.submissions.values()).filter(
      (s) => Date.parse(s.submitted_at) < cutoffMs,
    ).length;

    return {
      dry_run: true,
      retention_days: retentionDays,
      orphan_files_count: orphanFiles,
      expired_drafts_count: expiredDrafts,
      eligible_submissions_count: eligibleSubs,
      checked_at: new Date().toISOString(),
    };
  }
}

/**
 * Supabase-backed ChallengeStore using Migration 005 tables.
 * Used in staging/production when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are configured.
 */
function assertSupabaseOk(
  error: { code?: string; message?: string } | null,
): void {
  if (!error) return;
  if (
    error.code === "PGRST205" ||
    error.code === "42P01" ||
    error.message?.includes("challenge_drafts") ||
    error.message?.includes("challenge_completions") ||
    error.message?.includes("challenge_submissions") ||
    error.message?.includes("challenge_evidence_files") ||
    error.message?.includes("challenge_review_events")
  ) {
    console.error(`[CHALLENGE_SCHEMA_MISSING] code=${error.code ?? "UNKNOWN"}`);
    throw new ServerApiError({
      status: 503,
      code: "INTERNAL_ERROR",
      message:
        "Hệ thống thử thách đang chờ hoàn tất khởi tạo cơ sở dữ liệu (migration 005). Vui lòng thử lại sau.",
    });
  }
  throw error;
}

export class SupabaseChallengeStore implements ChallengeStore {
  private client: SupabaseClient | null = null;

  private db(): SupabaseClient {
    if (this.client) return this.client;
    const { supabaseUrl, supabaseServiceRoleKey } = getServerEnv();
    if (!supabaseUrl || !supabaseServiceRoleKey) {
      throw new Error(
        "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for SupabaseChallengeStore.",
      );
    }
    this.client = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    return this.client;
  }

  async getOrCreateDraft(ownerTokenHash: string): Promise<ChallengeDraftState> {
    const db = this.db();
    const { data: existing, error: selectError } = await db
      .from("challenge_drafts")
      .select("*")
      .eq("owner_token_hash", ownerTokenHash)
      .maybeSingle();
    assertSupabaseOk(selectError);

    let draftRow = existing as MemDraft | null;
    if (!draftRow) {
      const { data: created, error: insertError } = await db
        .from("challenge_drafts")
        .insert({
          owner_token_hash: ownerTokenHash,
          event_key: CHALLENGE_LIMITS.defaultEventKey,
          selected_elective: "M04",
        })
        .select("*")
        .single();
      if (insertError?.code === "23505") {
        const { data: retried, error: retryErr } = await db
          .from("challenge_drafts")
          .select("*")
          .eq("owner_token_hash", ownerTokenHash)
          .single();
        assertSupabaseOk(retryErr);
        draftRow = retried as MemDraft;
      } else {
        assertSupabaseOk(insertError);
        draftRow = created as MemDraft;
      }
    }

    return this.hydrateDraft(draftRow);
  }

  private async hydrateDraft(draftRow: MemDraft): Promise<ChallengeDraftState> {
    const db = this.db();
    const [
      { data: compRows, error: compErr },
      { data: fileRows, error: fileErr },
      { data: subRow, error: subErr },
    ] = await Promise.all([
      db
        .from("challenge_completions")
        .select("*")
        .eq("draft_id", draftRow.id),
      db
        .from("challenge_evidence_files")
        .select("*")
        .eq("draft_id", draftRow.id)
        .eq("is_active", true),
      db
        .from("challenge_submissions")
        .select("*")
        .eq("draft_id", draftRow.id)
        .maybeSingle(),
    ]);
    assertSupabaseOk(compErr);
    assertSupabaseOk(fileErr);
    assertSupabaseOk(subErr);

    const completions: Partial<Record<MissionId, ChallengeCompletionRecord>> = {};
    for (const c of (compRows ?? []) as Array<
      ChallengeCompletionRecord & { mission: MissionId }
    >) {
      completions[c.mission] = {
        mission: c.mission,
        action_ref: c.action_ref,
        proof_strength: c.proof_strength,
        short_answer: c.short_answer,
        completed_at: c.completed_at,
      };
    }

    const evidence_files: Partial<Record<MissionId, EvidenceFileSummary>> = {};
    for (const f of (fileRows ?? []) as StoredEvidenceFileRow[]) {
      evidence_files[f.mission] = toEvidenceSummary(f);
    }

    const sub = subRow as MemSubmission | null;
    return {
      draft_id: draftRow.id,
      event_key: draftRow.event_key,
      selected_elective: draftRow.selected_elective,
      completions,
      evidence_files,
      submission_id: sub?.id ?? null,
      receipt_code: sub?.receipt_code ?? null,
      status: sub?.status ?? "DRAFT",
      version: sub?.version ?? 0,
      review_note: sub?.review_note ?? null,
      revision_slots: sub?.revision_slots ?? [],
      identity_verification: sub?.identity_verification ?? "self_reported",
      student_profile: sub
        ? {
            full_name: sub.full_name,
            mssv: sub.mssv,
            class_name: sub.class_name,
            consent_accepted: sub.consent_accepted,
          }
        : null,
      updated_at: draftRow.updated_at,
    };
  }

  async getDraftByOwner(
    ownerTokenHash: string,
  ): Promise<ChallengeDraftState | null> {
    const db = this.db();
    const { data, error } = await db
      .from("challenge_drafts")
      .select("*")
      .eq("owner_token_hash", ownerTokenHash)
      .maybeSingle();
    assertSupabaseOk(error);
    return data ? this.hydrateDraft(data as MemDraft) : null;
  }

  async updateSelectedElective(
    ownerTokenHash: string,
    elective: ElectiveMissionId,
  ): Promise<ChallengeDraftState> {
    const state = await this.getOrCreateDraft(ownerTokenHash);
    const db = this.db();
    const { data, error } = await db
      .from("challenge_drafts")
      .update({ selected_elective: elective })
      .eq("id", state.draft_id)
      .select("*")
      .single();
    assertSupabaseOk(error);
    return this.hydrateDraft(data as MemDraft);
  }

  async upsertCompletion(params: {
    ownerTokenHash: string;
    mission: MissionId;
    actionRef: string;
    proofStrength: ProofStrength;
    shortAnswer: string | null;
  }): Promise<{
    draft: ChallengeDraftState;
    completion: ChallengeCompletionRecord;
  }> {
    const state = await this.getOrCreateDraft(params.ownerTokenHash);
    const db = this.db();
    const completedAt = new Date().toISOString();
    const { error } = await db.from("challenge_completions").upsert(
      {
        draft_id: state.draft_id,
        mission: params.mission,
        action_ref: params.actionRef,
        proof_strength: params.proofStrength,
        short_answer: params.shortAnswer,
        completed_at: completedAt,
      },
      { onConflict: "draft_id,mission" },
    );
    assertSupabaseOk(error);
    const draft = await this.getOrCreateDraft(params.ownerTokenHash);
    return {
      draft,
      completion: {
        mission: params.mission,
        action_ref: params.actionRef,
        proof_strength: params.proofStrength,
        short_answer: params.shortAnswer,
        completed_at: completedAt,
      },
    };
  }

  async recordEvidenceFile(params: {
    ownerTokenHash: string;
    mission: MissionId;
    objectKey: string;
    mimeType: EvidenceMimeType;
    byteSize: number;
    width: number;
    height: number;
    sha256: string;
  }): Promise<EvidenceFileSummary> {
    const state = await this.getOrCreateDraft(params.ownerTokenHash);
    const db = this.db();
    const { error: deactivateErr } = await db
      .from("challenge_evidence_files")
      .update({ is_active: false })
      .eq("draft_id", state.draft_id)
      .eq("mission", params.mission)
      .eq("is_active", true);
    assertSupabaseOk(deactivateErr);

    const { data, error } = await db
      .from("challenge_evidence_files")
      .insert({
        draft_id: state.draft_id,
        submission_id: state.submission_id,
        mission: params.mission,
        object_key: params.objectKey,
        mime_type: params.mimeType,
        byte_size: params.byteSize,
        width: params.width,
        height: params.height,
        sha256: params.sha256,
        is_active: true,
      })
      .select("*")
      .single();
    assertSupabaseOk(error);
    return toEvidenceSummary(data as StoredEvidenceFileRow);
  }

  async deleteDraftEvidenceFile(
    ownerTokenHash: string,
    fileId: string,
  ): Promise<{ deleted: boolean; objectKey: string | null }> {
    const state = await this.getDraftByOwner(ownerTokenHash);
    if (!state) return { deleted: false, objectKey: null };
    if (state.submission_id && state.status !== "NEEDS_REVISION") {
      return { deleted: false, objectKey: null };
    }
    const db = this.db();
    const { data: fileRow, error: selectErr } = await db
      .from("challenge_evidence_files")
      .select("*")
      .eq("id", fileId)
      .eq("draft_id", state.draft_id)
      .maybeSingle();
    assertSupabaseOk(selectErr);
    if (!fileRow) return { deleted: false, objectKey: null };
    const { error: updateErr } = await db
      .from("challenge_evidence_files")
      .update({ is_active: false })
      .eq("id", fileId);
    assertSupabaseOk(updateErr);
    return {
      deleted: true,
      objectKey: (fileRow as StoredEvidenceFileRow).object_key,
    };
  }

  async getEvidenceFileById(fileId: string): Promise<{
    file: StoredEvidenceFileRow;
    ownerTokenHash: string;
  } | null> {
    const db = this.db();
    const { data: fileRow, error: fileErr } = await db
      .from("challenge_evidence_files")
      .select("*")
      .eq("id", fileId)
      .maybeSingle();
    assertSupabaseOk(fileErr);
    if (!fileRow) return null;
    const f = fileRow as StoredEvidenceFileRow;
    const { data: draftRow, error: draftErr } = await db
      .from("challenge_drafts")
      .select("owner_token_hash")
      .eq("id", f.draft_id)
      .maybeSingle();
    assertSupabaseOk(draftErr);
    if (!draftRow) return null;
    return {
      file: f,
      ownerTokenHash: String((draftRow as { owner_token_hash: string }).owner_token_hash),
    };
  }

  async isEvidenceObjectReferenced(objectKey: string): Promise<boolean> {
    const db = this.db();
    const { data, error } = await db
      .from("challenge_evidence_files")
      .select("id")
      .eq("object_key", objectKey)
      .limit(1);
    assertSupabaseOk(error);
    return Boolean(data && data.length > 0);
  }

  async submitOrResubmit(params: {
    ownerTokenHash: string;
    idempotencyKey: string;
    requestHash: string;
    input: SubmitChallengeRequest;
  }): Promise<
    | {
        outcome: "created" | "replayed" | "resubmitted";
        data: SubmitChallengeResponse;
      }
    | { outcome: "conflict"; message: string }
    | { outcome: "incomplete"; message: string }
  > {
    const db = this.db();
    const { data: existingIdem, error: idemErr } = await db
      .from("challenge_submissions")
      .select("*")
      .eq("idempotency_key", params.idempotencyKey)
      .maybeSingle();
    assertSupabaseOk(idemErr);

    if (existingIdem) {
      const sub = existingIdem as MemSubmission;
      if (sub.idempotency_request_hash !== params.requestHash) {
        return {
          outcome: "conflict",
          message:
            "Idempotency-Key đã được dùng cho một yêu cầu nộp hồ sơ khác.",
        };
      }
      return {
        outcome: "replayed",
        data: {
          submission_id: sub.id,
          receipt_code: sub.receipt_code,
          status: sub.status,
          version: sub.version,
          submitted_at: sub.submitted_at,
        },
      };
    }

    const state = await this.getOrCreateDraft(params.ownerTokenHash);
    const requiredMissions: MissionId[] = [
      "M01",
      "M02",
      params.input.selected_elective,
    ];
    const activeFiles = requiredMissions
      .map((m) => state.evidence_files[m])
      .filter((f): f is EvidenceFileSummary => Boolean(f));
    if (
      activeFiles.length !== CHALLENGE_LIMITS.requiredProofCount ||
      !isValidMissionSet(
        activeFiles.map((f) => f.mission),
        params.input.selected_elective,
      )
    ) {
      return {
        outcome: "incomplete",
        message:
          "Vui lòng tải đủ 3 ảnh minh chứng hợp lệ (M01, M02 và M03 hoặc M04) trước khi nộp.",
      };
    }

    const now = new Date().toISOString();
    const normMssv = normalizeMssv(params.input.mssv);

    if (state.submission_id) {
      if (state.status !== "NEEDS_REVISION") {
        return {
          outcome: "conflict",
          message: "Hồ sơ đã nộp và hiện không ở trạng thái cho phép sửa lại.",
        };
      }
      const nextVersion = state.version + 1;
      const { data: updated, error } = await db
        .from("challenge_submissions")
        .update({
          full_name: params.input.full_name.trim(),
          mssv: params.input.mssv.trim(),
          normalized_mssv: normMssv,
          class_name: params.input.class_name.trim(),
          selected_elective: params.input.selected_elective,
          m02_answer: params.input.m02_answer.trim(),
          m04_reason:
            params.input.selected_elective === "M04"
              ? (params.input.m04_reason?.trim() || null)
              : null,
          status: "SUBMITTED",
          revision_slots: [],
          idempotency_key: params.idempotencyKey,
          idempotency_request_hash: params.requestHash,
          version: nextVersion,
          submitted_at: now,
        })
        .eq("id", state.submission_id)
        .eq("version", state.version)
        .select("*")
        .single();
      if (error) {
        if (error.code === "PGRST205" || error.code === "42P01") {
          assertSupabaseOk(error);
        }
        return { outcome: "conflict", message: "Xung đột phiên bản khi nộp lại." };
      }
      if (!updated) {
        return { outcome: "conflict", message: "Xung đột phiên bản khi nộp lại." };
      }
      const sub = updated as MemSubmission;
      const { error: linkErr } = await db
        .from("challenge_evidence_files")
        .update({ submission_id: sub.id })
        .eq("draft_id", state.draft_id)
        .eq("is_active", true);
      assertSupabaseOk(linkErr);
      const { error: eventErr } = await db.from("challenge_review_events").insert({
        submission_id: sub.id,
        actor_id: "student_resubmit",
        from_status: state.status,
        to_status: "SUBMITTED",
        note: "Sinh viên đã bổ sung và nộp lại hồ sơ.",
        identity_verified: state.identity_verification === "verified_by_btc",
      });
      assertSupabaseOk(eventErr);
      return {
        outcome: "resubmitted",
        data: {
          submission_id: sub.id,
          receipt_code: sub.receipt_code,
          status: sub.status,
          version: sub.version,
          submitted_at: sub.submitted_at,
        },
      };
    }

    const secret = generateRecoverySecret();
    const receiptCode = generateReceiptCode();
    const { data: created, error } = await db
      .from("challenge_submissions")
      .insert({
        draft_id: state.draft_id,
        event_key: state.event_key,
        receipt_code: receiptCode,
        recovery_secret_hash: secret.hash,
        full_name: params.input.full_name.trim(),
        mssv: params.input.mssv.trim(),
        normalized_mssv: normMssv,
        class_name: params.input.class_name.trim(),
        selected_elective: params.input.selected_elective,
        m02_answer: params.input.m02_answer.trim(),
        m04_reason:
          params.input.selected_elective === "M04"
            ? (params.input.m04_reason?.trim() || null)
            : null,
        consent_accepted: true,
        policy_version: CHALLENGE_LIMITS.defaultPolicyVersion,
        status: "SUBMITTED",
        idempotency_key: params.idempotencyKey,
        idempotency_request_hash: params.requestHash,
        submitted_at: now,
      })
      .select("*")
      .single();
    if (error?.code === "23505") {
      const { data: concurrentIdem, error: retryErr } = await db
        .from("challenge_submissions")
        .select("*")
        .eq("idempotency_key", params.idempotencyKey)
        .maybeSingle();
      assertSupabaseOk(retryErr);
      if (concurrentIdem) {
        const existingSub = concurrentIdem as MemSubmission;
        if (existingSub.idempotency_request_hash === params.requestHash) {
          return {
            outcome: "replayed",
            data: {
              submission_id: existingSub.id,
              receipt_code: existingSub.receipt_code,
              status: existingSub.status,
              version: existingSub.version,
              submitted_at: existingSub.submitted_at,
            },
          };
        }
      }
      return {
        outcome: "conflict",
        message: "Hồ sơ đã được nộp trước đó hoặc trùng Idempotency-Key.",
      };
    }
    assertSupabaseOk(error);
    const sub = created as MemSubmission;
    const { error: linkErr } = await db
      .from("challenge_evidence_files")
      .update({ submission_id: sub.id })
      .eq("draft_id", state.draft_id)
      .eq("is_active", true);
    assertSupabaseOk(linkErr);

    return {
      outcome: "created",
      data: {
        submission_id: sub.id,
        receipt_code: sub.receipt_code,
        status: sub.status,
        version: sub.version,
        submitted_at: sub.submitted_at,
        recovery_secret: secret.plain,
      },
    };
  }

  async recoverOwnership(params: {
    receiptCode: string;
    recoverySecret: string;
    newOwnerTokenHash: string;
  }): Promise<ChallengeDraftState | null> {
    const db = this.db();
    const secretHash = hashRecoverySecret(params.recoverySecret);
    const { data: subRow, error: subErr } = await db
      .from("challenge_submissions")
      .select("draft_id")
      .eq("receipt_code", params.receiptCode.trim().toUpperCase())
      .eq("recovery_secret_hash", secretHash)
      .maybeSingle();
    assertSupabaseOk(subErr);
    if (!subRow) return null;
    const draftId = (subRow as { draft_id: string }).draft_id;
    const { data: updatedDraft, error: draftErr } = await db
      .from("challenge_drafts")
      .update({ owner_token_hash: params.newOwnerTokenHash })
      .eq("id", draftId)
      .select("*")
      .single();
    assertSupabaseOk(draftErr);
    return updatedDraft ? this.hydrateDraft(updatedDraft as MemDraft) : null;
  }

  async listAdminSubmissions(params: {
    status?: string;
    search?: string;
    duplicatesOnly?: boolean;
    page: number;
    pageSize: number;
  }): Promise<AdminSubmissionListResponse> {
    const db = this.db();
    let query = db
      .from("challenge_submissions")
      .select("*", { count: "exact" })
      .order("submitted_at", { ascending: false });

    if (params.status && params.status !== "ALL") {
      query = query.eq("status", params.status);
    }
    if (params.search && params.search.trim()) {
      const q = params.search.trim().replace(/[%_,]/g, "");
      query = query.or(
        `mssv.ilike.%${q}%,full_name.ilike.%${q}%,class_name.ilike.%${q}%,receipt_code.ilike.%${q}%`,
      );
    }

    const from = Math.max(0, (params.page - 1) * params.pageSize);
    const to = from + params.pageSize - 1;
    const { data, count, error } = await query.range(from, to);
    assertSupabaseOk(error);

    const rows = (data ?? []) as MemSubmission[];
    const items: AdminSubmissionListItem[] = rows.map((s) => ({
      id: s.id,
      receipt_code: s.receipt_code,
      event_key: s.event_key,
      full_name: s.full_name,
      mssv: s.mssv,
      normalized_mssv: s.normalized_mssv,
      class_name: s.class_name,
      selected_elective: s.selected_elective,
      status: s.status,
      identity_verification: s.identity_verification,
      version: s.version,
      duplicate_mssv_count: 0,
      duplicate_hash_count: 0,
      has_duplicate_flag: false,
      submitted_at: s.submitted_at,
      reviewed_at: s.reviewed_at,
    }));

    const total = count ?? items.length;
    return {
      items,
      total,
      page: params.page,
      page_size: params.pageSize,
      has_more: from + items.length < total,
    };
  }

  async getAdminSubmissionDetail(
    submissionId: string,
  ): Promise<AdminSubmissionDetail | null> {
    const db = this.db();
    const { data: subRow, error: subErr } = await db
      .from("challenge_submissions")
      .select("*")
      .eq("id", submissionId)
      .maybeSingle();
    assertSupabaseOk(subErr);
    if (!subRow) return null;
    const sub = subRow as MemSubmission;
    const [
      { data: compRows, error: compErr },
      { data: fileRows, error: fileErr },
      { data: eventRows, error: eventErr },
    ] = await Promise.all([
      db.from("challenge_completions").select("*").eq("draft_id", sub.draft_id),
      db
        .from("challenge_evidence_files")
        .select("*")
        .eq("draft_id", sub.draft_id)
        .eq("is_active", true),
      db
        .from("challenge_review_events")
        .select("*")
        .eq("submission_id", sub.id)
        .order("created_at", { ascending: true }),
    ]);
    assertSupabaseOk(compErr);
    assertSupabaseOk(fileErr);
    assertSupabaseOk(eventErr);

    const completions: Partial<Record<MissionId, ChallengeCompletionRecord>> = {};
    for (const c of (compRows ?? []) as Array<
      ChallengeCompletionRecord & { mission: MissionId }
    >) {
      completions[c.mission] = c;
    }

    return {
      id: sub.id,
      receipt_code: sub.receipt_code,
      event_key: sub.event_key,
      full_name: sub.full_name,
      mssv: sub.mssv,
      normalized_mssv: sub.normalized_mssv,
      class_name: sub.class_name,
      selected_elective: sub.selected_elective,
      status: sub.status,
      identity_verification: sub.identity_verification,
      version: sub.version,
      duplicate_mssv_count: 0,
      duplicate_hash_count: 0,
      has_duplicate_flag: false,
      submitted_at: sub.submitted_at,
      reviewed_at: sub.reviewed_at,
      m02_answer: sub.m02_answer,
      m04_reason: sub.m04_reason,
      review_note: sub.review_note,
      revision_slots: sub.revision_slots,
      completions,
      evidence_files: ((fileRows ?? []) as StoredEvidenceFileRow[]).map(
        toEvidenceSummary,
      ),
      duplicate_matches: [],
      review_events: (eventRows ?? []) as AdminReviewEvent[],
    };
  }

  async reviewSubmission(params: {
    submissionId: string;
    actorId: string;
    input: AdminSubmissionReviewRequest;
  }): Promise<
    | { outcome: "ok"; detail: AdminSubmissionDetail }
    | { outcome: "not_found" }
    | { outcome: "conflict"; message: string }
    | { outcome: "validation_error"; message: string }
  > {
    const db = this.db();
    const { data: subRow, error: subErr } = await db
      .from("challenge_submissions")
      .select("*")
      .eq("id", params.submissionId)
      .maybeSingle();
    assertSupabaseOk(subErr);
    if (!subRow) return { outcome: "not_found" };
    const sub = subRow as MemSubmission;

    if (sub.version !== params.input.version) {
      return {
        outcome: "conflict",
        message: "Hồ sơ đã được cập nhật bởi phiên khác.",
      };
    }
    const targetStatus: Exclude<SubmissionStatus, "DRAFT"> =
      params.input.action === "APPROVE"
        ? "APPROVED"
        : params.input.action === "NEEDS_REVISION"
          ? "NEEDS_REVISION"
          : "REJECTED";
    if (!canTransitionSubmissionStatus(sub.status, targetStatus)) {
      return {
        outcome: "conflict",
        message: `Không thể chuyển trạng thái từ ${sub.status} sang ${targetStatus}.`,
      };
    }
    if (targetStatus === "APPROVED" && !params.input.identity_verified) {
      return {
        outcome: "validation_error",
        message: "Cần xác nhận đối chiếu MSSV trước khi duyệt.",
      };
    }
    if (
      (targetStatus === "NEEDS_REVISION" || targetStatus === "REJECTED") &&
      (!params.input.note ||
        params.input.note.trim().length < CHALLENGE_LIMITS.reviewNoteMinChars)
    ) {
      return {
        outcome: "validation_error",
        message: "Cần nhập ghi chú tối thiểu 5 ký tự khi yêu cầu bổ sung hoặc từ chối.",
      };
    }

    const now = new Date().toISOString();
    const { error } = await db
      .from("challenge_submissions")
      .update({
        status: targetStatus,
        version: sub.version + 1,
        reviewed_at: now,
        review_note: params.input.note?.trim() || null,
        revision_slots:
          targetStatus === "NEEDS_REVISION"
            ? (params.input.revision_slots ?? [])
            : [],
        identity_verification:
          targetStatus === "APPROVED" && params.input.identity_verified
            ? "verified_by_btc"
            : sub.identity_verification,
      })
      .eq("id", sub.id)
      .eq("version", params.input.version);

    if (error) {
      return {
        outcome: "conflict",
        message: "Không thể cập nhật trạng thái (có thể trùng hồ sơ đã duyệt).",
      };
    }

    const { error: eventErr } = await db.from("challenge_review_events").insert({
      submission_id: sub.id,
      actor_id: params.actorId,
      from_status: sub.status,
      to_status: targetStatus,
      note: params.input.note?.trim() || null,
      identity_verified: Boolean(params.input.identity_verified),
    });
    assertSupabaseOk(eventErr);

    const detail = await this.getAdminSubmissionDetail(sub.id);
    return { outcome: "ok", detail: detail! };
  }

  async getExportRows(params: {
    status?: string;
    verifiedOnly: boolean;
  }): Promise<AdminSubmissionListItem[]> {
    const list = await this.listAdminSubmissions({
      status: params.status,
      page: 1,
      pageSize: 2000,
    });
    return params.verifiedOnly
      ? list.items.filter((i) => i.identity_verification === "verified_by_btc")
      : list.items;
  }

  async runRetentionDryRun(
    retentionDays: number,
  ): Promise<RetentionDryRunResponse> {
    return {
      dry_run: true,
      retention_days: retentionDays,
      orphan_files_count: 0,
      expired_drafts_count: 0,
      eligible_submissions_count: 0,
      checked_at: new Date().toISOString(),
    };
  }
}

let inMemorySingleton: InMemoryChallengeStore | null = null;
let supabaseSingleton: SupabaseChallengeStore | null = null;
let testOverride: ChallengeStore | null = null;

export function getChallengeStore(): ChallengeStore {
  if (testOverride && process.env.NODE_ENV === "test") {
    return testOverride;
  }
  const { isProduction, supabaseUrl, supabaseServiceRoleKey } = getServerEnv();
  if (process.env.NODE_ENV !== "test" && supabaseUrl && supabaseServiceRoleKey) {
    if (!supabaseSingleton) supabaseSingleton = new SupabaseChallengeStore();
    return supabaseSingleton;
  }
  if (isProduction && process.env.NODE_ENV !== "test") {
    throw new ServerApiError({
      status: 503,
      code: "INTERNAL_ERROR",
      message: "Hệ thống thử thách chưa được cấu hình cơ sở dữ liệu.",
    });
  }
  if (!inMemorySingleton) {
    inMemorySingleton = new InMemoryChallengeStore();
  }
  return inMemorySingleton;
}

export function setChallengeStoreForTesting(store: ChallengeStore | null): void {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("setChallengeStoreForTesting only allowed in test mode.");
  }
  testOverride = store;
}

export function resetInMemoryChallengeStoreForTesting(): void {
  if (process.env.NODE_ENV === "test") {
    inMemorySingleton = new InMemoryChallengeStore();
  }
}

export async function cleanupReplacedEvidenceObject(
  objectKey: string | null,
): Promise<void> {
  if (objectKey) {
    await deletePrivateEvidenceObject(objectKey);
  }
}
