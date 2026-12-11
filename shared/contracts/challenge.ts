import { ApiError } from "./errors";
import { countUnicodeChars } from "./wishes";

export type MissionId = "M01" | "M02" | "M03" | "M04";
export type ElectiveMissionId = "M03" | "M04";

export type SubmissionStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "APPROVED"
  | "NEEDS_REVISION"
  | "REJECTED";

export type IdentityVerificationStatus = "self_reported" | "verified_by_btc";
export type ProofStrength = "server_receipt" | "manual_screenshot";

export type EvidenceMimeType = "image/jpeg" | "image/png" | "image/webp";

export const CHALLENGE_LIMITS = {
  requiredProofCount: 3,
  maxInputFileBytes: 10 * 1024 * 1024, // 10 MiB
  maxStoredFileBytes: 2 * 1024 * 1024, // 2 MiB
  maxImagePixels: 16_000_000, // 16 MP
  maxDimensionPx: 8192,
  minDimensionPx: 64,
  allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"] as readonly EvidenceMimeType[],
  answerMinChars: 10,
  answerMaxChars: 300,
  fullNameMinChars: 2,
  fullNameMaxChars: 80,
  mssvMinChars: 4,
  mssvMaxChars: 24,
  classNameMinChars: 2,
  classNameMaxChars: 40,
  reviewNoteMinChars: 5,
  reviewNoteMaxChars: 500,
  defaultEventKey: "winter-lights-2026",
  defaultPolicyVersion: "2026.1",
  defaultRetentionDays: 90,
} as const;

export const ALLOWED_SUBMISSION_TRANSITIONS: Record<
  SubmissionStatus,
  readonly SubmissionStatus[]
> = {
  DRAFT: ["SUBMITTED"],
  SUBMITTED: ["APPROVED", "NEEDS_REVISION", "REJECTED"],
  NEEDS_REVISION: ["SUBMITTED"],
  APPROVED: [],
  REJECTED: [],
};

/**
 * Normalize MSSV for internal duplicate comparison while preserving
 * the raw student-entered string (including leading zeros) for display/export.
 */
export function normalizeMssv(raw: string): string {
  return raw.trim().replace(/\s+/g, "").toUpperCase();
}

export function isValidMssvFormat(raw: string): boolean {
  const normalized = normalizeMssv(raw);
  if (
    normalized.length < CHALLENGE_LIMITS.mssvMinChars ||
    normalized.length > CHALLENGE_LIMITS.mssvMaxChars
  ) {
    return false;
  }
  return /^[A-Z0-9_-]+$/.test(normalized);
}

export function isValidShortAnswer(text: string): boolean {
  const len = countUnicodeChars(text.trim());
  return (
    len >= CHALLENGE_LIMITS.answerMinChars &&
    len <= CHALLENGE_LIMITS.answerMaxChars
  );
}

export function isValidMissionSet(
  missions: readonly MissionId[],
  elective: ElectiveMissionId,
): boolean {
  const unique = new Set(missions);
  if (unique.size !== CHALLENGE_LIMITS.requiredProofCount) {
    return false;
  }
  return unique.has("M01") && unique.has("M02") && unique.has(elective);
}

export function canTransitionSubmissionStatus(
  from: SubmissionStatus,
  to: SubmissionStatus,
): boolean {
  return ALLOWED_SUBMISSION_TRANSITIONS[from].includes(to);
}

export interface ChallengeCompletionRecord {
  mission: MissionId;
  action_ref: string;
  proof_strength: ProofStrength;
  short_answer: string | null;
  completed_at: string;
}

export interface EvidenceFileSummary {
  id: string;
  mission: MissionId;
  mime_type: EvidenceMimeType;
  byte_size: number;
  width: number;
  height: number;
  sha256: string;
  uploaded_at: string;
  preview_url: string;
}

export interface ChallengeDraftState {
  draft_id: string;
  event_key: string;
  selected_elective: ElectiveMissionId;
  completions: Partial<Record<MissionId, ChallengeCompletionRecord>>;
  evidence_files: Partial<Record<MissionId, EvidenceFileSummary>>;
  submission_id: string | null;
  receipt_code: string | null;
  status: SubmissionStatus;
  version: number;
  review_note: string | null;
  revision_slots: MissionId[];
  identity_verification: IdentityVerificationStatus;
  student_profile: {
    full_name: string;
    mssv: string;
    class_name: string;
    consent_accepted: boolean;
  } | null;
  updated_at: string;
}

export function computeChallengeProgress(draft: {
  selected_elective: ElectiveMissionId;
  completions: Partial<Record<MissionId, ChallengeCompletionRecord>>;
}): { completedCount: number; totalRequired: number; readyForEvidence: boolean } {
  const required: MissionId[] = ["M01", "M02", draft.selected_elective];
  const completedCount = required.filter((m) => Boolean(draft.completions[m])).length;
  return {
    completedCount,
    totalRequired: CHALLENGE_LIMITS.requiredProofCount,
    readyForEvidence: completedCount === CHALLENGE_LIMITS.requiredProofCount,
  };
}

export interface RecordCompletionRequest {
  mission: MissionId;
  action_ref?: string;
  short_answer?: string;
  proof_strength?: ProofStrength;
}

export interface UpdateDraftElectiveRequest {
  selected_elective: ElectiveMissionId;
}

export interface SubmitChallengeRequest {
  full_name: string;
  mssv: string;
  class_name: string;
  consent_accepted: true;
  selected_elective: ElectiveMissionId;
  m02_answer: string;
  m04_reason?: string;
}

export interface SubmitChallengeResponse {
  submission_id: string;
  receipt_code: string;
  status: SubmissionStatus;
  version: number;
  submitted_at: string;
  recovery_secret?: string;
}

export interface RecoverSubmissionRequest {
  receipt_code: string;
  recovery_secret: string;
}

export interface AdminSubmissionListItem {
  id: string;
  receipt_code: string;
  event_key: string;
  full_name: string;
  mssv: string;
  normalized_mssv: string;
  class_name: string;
  selected_elective: ElectiveMissionId;
  status: Exclude<SubmissionStatus, "DRAFT">;
  identity_verification: IdentityVerificationStatus;
  version: number;
  duplicate_mssv_count: number;
  duplicate_hash_count: number;
  has_duplicate_flag: boolean;
  submitted_at: string;
  reviewed_at: string | null;
}

export interface AdminReviewEvent {
  id: string;
  actor_id: string;
  from_status: SubmissionStatus;
  to_status: SubmissionStatus;
  note: string | null;
  identity_verified: boolean;
  created_at: string;
}

export interface AdminSubmissionDetail extends AdminSubmissionListItem {
  m02_answer: string;
  m04_reason: string | null;
  review_note: string | null;
  revision_slots: MissionId[];
  completions: Partial<Record<MissionId, ChallengeCompletionRecord>>;
  evidence_files: EvidenceFileSummary[];
  duplicate_matches: Array<{
    submission_id: string;
    receipt_code: string;
    reason: "SAME_MSSV" | "SAME_IMAGE_HASH" | "REUSED_IMAGE_IN_SUBMISSION";
    status: SubmissionStatus;
  }>;
  review_events: AdminReviewEvent[];
}

export interface AdminSubmissionListResponse {
  items: AdminSubmissionListItem[];
  total: number;
  page: number;
  page_size: number;
  has_more: boolean;
}

export type AdminSubmissionReviewAction =
  | "APPROVE"
  | "NEEDS_REVISION"
  | "REJECT";

export interface AdminSubmissionReviewRequest {
  action: AdminSubmissionReviewAction;
  version: number;
  note?: string;
  revision_slots?: MissionId[];
  identity_verified?: boolean;
}

export interface RetentionDryRunResponse {
  dry_run: true;
  retention_days: number;
  orphan_files_count: number;
  expired_drafts_count: number;
  eligible_submissions_count: number;
  checked_at: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isMissionId(value: unknown): value is MissionId {
  return value === "M01" || value === "M02" || value === "M03" || value === "M04";
}

export function isElectiveMissionId(value: unknown): value is ElectiveMissionId {
  return value === "M03" || value === "M04";
}

export function isSubmissionStatus(value: unknown): value is SubmissionStatus {
  return (
    value === "DRAFT" ||
    value === "SUBMITTED" ||
    value === "APPROVED" ||
    value === "NEEDS_REVISION" ||
    value === "REJECTED"
  );
}

export function parseChallengeDraftState(raw: unknown): ChallengeDraftState {
  if (!isRecord(raw) || typeof raw.draft_id !== "string") {
    throw ApiError.fromInvalidResponse("Invalid ChallengeDraftState.");
  }
  return raw as unknown as ChallengeDraftState;
}

export function parseSubmitChallengeResponse(raw: unknown): SubmitChallengeResponse {
  if (
    !isRecord(raw) ||
    typeof raw.submission_id !== "string" ||
    typeof raw.receipt_code !== "string" ||
    !isSubmissionStatus(raw.status)
  ) {
    throw ApiError.fromInvalidResponse("Invalid SubmitChallengeResponse.");
  }
  return raw as unknown as SubmitChallengeResponse;
}

export function parseAdminSubmissionListResponse(
  raw: unknown,
): AdminSubmissionListResponse {
  if (!isRecord(raw) || !Array.isArray(raw.items)) {
    throw ApiError.fromInvalidResponse("Invalid AdminSubmissionListResponse.");
  }
  return raw as unknown as AdminSubmissionListResponse;
}

export function parseAdminSubmissionDetail(
  raw: unknown,
): AdminSubmissionDetail {
  if (!isRecord(raw) || typeof raw.id !== "string" || !Array.isArray(raw.evidence_files)) {
    throw ApiError.fromInvalidResponse("Invalid AdminSubmissionDetail.");
  }
  return raw as unknown as AdminSubmissionDetail;
}
