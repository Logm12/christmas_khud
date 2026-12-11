"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CHALLENGE_LIMITS,
  type ChallengeDraftState,
  type ElectiveMissionId,
  type EvidenceFileSummary,
  type MissionId,
  type SubmitChallengeRequest,
  type SubmitChallengeResponse,
} from "@/shared/contracts";

const MOCK_DRAFT_STORAGE_KEY = "wl_mock_challenge_draft_v1";

function isMockMode(): boolean {
  return process.env.NEXT_PUBLIC_USE_MOCK_API === "true";
}

function createInitialMockDraft(): ChallengeDraftState {
  const now = new Date().toISOString();
  const base: ChallengeDraftState = {
    draft_id: "mock-draft-1",
    event_key: CHALLENGE_LIMITS.defaultEventKey,
    selected_elective: "M04",
    completions: {},
    evidence_files: {},
    submission_id: null,
    receipt_code: null,
    status: "DRAFT",
    version: 0,
    review_note: null,
    revision_slots: [],
    identity_verification: "self_reported",
    student_profile: null,
    updated_at: now,
  };
  if (typeof window !== "undefined") {
    try {
      const m02Raw = window.sessionStorage.getItem("wl_m02_receipt_preview");
      if (m02Raw) {
        base.completions.M02 = JSON.parse(m02Raw);
      }
      const m03Raw = window.sessionStorage.getItem("wl_m03_receipt_preview");
      if (m03Raw) {
        base.completions.M03 = JSON.parse(m03Raw);
      }
      const wishRaw = window.sessionStorage.getItem("wl_last_wish_receipt");
      if (wishRaw) {
        const parsedWish = JSON.parse(wishRaw) as { id?: string };
        if (parsedWish.id) {
          base.completions.M01 = {
            mission: "M01",
            action_ref: `M01-${parsedWish.id.slice(0, 8).toUpperCase()}`,
            proof_strength: "server_receipt",
            short_answer: null,
            completed_at: now,
          };
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  return base;
}

function readMockDraft(): ChallengeDraftState {
  if (typeof window === "undefined") return createInitialMockDraft();
  try {
    const raw = window.sessionStorage.getItem(MOCK_DRAFT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ChallengeDraftState;
      const fresh = createInitialMockDraft();
      return {
        ...parsed,
        completions: { ...fresh.completions, ...parsed.completions },
      };
    }
  } catch {
    // ignore
  }
  const initial = createInitialMockDraft();
  saveMockDraft(initial);
  return initial;
}

function saveMockDraft(draft: ChallengeDraftState): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(MOCK_DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // ignore
  }
}

export function useChallengeDraft() {
  const [draft, setDraft] = useState<ChallengeDraftState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDraft = useCallback(async (): Promise<ChallengeDraftState> => {
    if (isMockMode()) {
      return readMockDraft();
    }
    const res = await fetch("/api/challenge/draft", {
      cache: "no-store",
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      throw new Error(
        errBody?.error?.message ?? "Không thể tải tiến độ thử thách.",
      );
    }
    return (await res.json()) as ChallengeDraftState;
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await loadDraft();
      setDraft(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi kết nối.");
    } finally {
      setLoading(false);
    }
  }, [loadDraft]);

  useEffect(() => {
    let cancelled = false;
    loadDraft()
      .then((data) => {
        if (cancelled) return;
        setDraft(data);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Lỗi kết nối.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadDraft]);

  const setElective = async (elective: ElectiveMissionId) => {
    if (isMockMode()) {
      const current = readMockDraft();
      const updated = {
        ...current,
        selected_elective: elective,
        updated_at: new Date().toISOString(),
      };
      saveMockDraft(updated);
      setDraft(updated);
      return;
    }
    const res = await fetch("/api/challenge/draft", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ selected_elective: elective }),
    });
    if (res.ok) {
      setDraft((await res.json()) as ChallengeDraftState);
    }
  };

  const recordCompletion = async (params: {
    mission: MissionId;
    action_ref?: string;
    short_answer?: string;
  }) => {
    if (isMockMode()) {
      const current = readMockDraft();
      const ref =
        params.action_ref ??
        `${params.mission}-${Date.now().toString(36).toUpperCase()}`;
      const updated: ChallengeDraftState = {
        ...current,
        completions: {
          ...current.completions,
          [params.mission]: {
            mission: params.mission,
            action_ref: ref,
            proof_strength:
              params.mission === "M03" ? "manual_screenshot" : "server_receipt",
            short_answer: params.short_answer ?? null,
            completed_at: new Date().toISOString(),
          },
        },
        updated_at: new Date().toISOString(),
      };
      saveMockDraft(updated);
      setDraft(updated);
      return updated;
    }

    const res = await fetch("/api/challenge/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      throw new Error(errBody?.error?.message ?? "Không thể lưu ghi nhận.");
    }
    const data = (await res.json()) as { draft: ChallengeDraftState };
    setDraft(data.draft);
    return data.draft;
  };

  const uploadEvidence = async (
    mission: MissionId,
    file: File,
    previewDataUrl?: string,
  ): Promise<EvidenceFileSummary> => {
    if (isMockMode()) {
      const current = readMockDraft();
      const summary: EvidenceFileSummary = {
        id: `mock-file-${mission}-${Date.now()}`,
        mission,
        mime_type:
          file.type === "image/png" || file.type === "image/webp"
            ? file.type
            : "image/jpeg",
        byte_size: file.size,
        width: 800,
        height: 600,
        sha256: "mock-sha256",
        uploaded_at: new Date().toISOString(),
        preview_url: previewDataUrl ?? "",
      };
      const updated: ChallengeDraftState = {
        ...current,
        evidence_files: {
          ...current.evidence_files,
          [mission]: summary,
        },
      };
      saveMockDraft(updated);
      setDraft(updated);
      return summary;
    }

    const form = new FormData();
    form.set("mission", mission);
    form.set("file", file);
    const res = await fetch("/api/challenge/uploads", {
      method: "POST",
      body: form,
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      throw new Error(errBody?.error?.message ?? "Tải ảnh thất bại.");
    }
    const data = (await res.json()) as { file: EvidenceFileSummary };
    await refresh();
    return data.file;
  };

  const removeEvidence = async (mission: MissionId, fileId: string) => {
    if (isMockMode()) {
      const current = readMockDraft();
      const nextFiles = { ...current.evidence_files };
      delete nextFiles[mission];
      const updated = { ...current, evidence_files: nextFiles };
      saveMockDraft(updated);
      setDraft(updated);
      return;
    }

    const res = await fetch(`/api/challenge/uploads/${encodeURIComponent(fileId)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await refresh();
    }
  };

  const submitChallenge = async (
    input: SubmitChallengeRequest,
    idempotencyKey: string,
  ): Promise<SubmitChallengeResponse> => {
    if (isMockMode()) {
      const current = readMockDraft();
      const response: SubmitChallengeResponse = {
        submission_id: current.submission_id ?? `mock-sub-${Date.now()}`,
        receipt_code: current.receipt_code ?? "WL26-MOCK-0001",
        status: "SUBMITTED",
        version: current.version + 1,
        submitted_at: new Date().toISOString(),
        recovery_secret: current.submission_id
          ? undefined
          : "WLR-MOCK-SECRET-0001",
      };
      const updated: ChallengeDraftState = {
        ...current,
        submission_id: response.submission_id,
        receipt_code: response.receipt_code,
        status: "SUBMITTED",
        version: response.version,
        student_profile: {
          full_name: input.full_name,
          mssv: input.mssv,
          class_name: input.class_name,
          consent_accepted: true,
        },
      };
      saveMockDraft(updated);
      setDraft(updated);
      return response;
    }

    const res = await fetch("/api/challenge/submit", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(input),
    });
    const body = (await res.json().catch(() => null)) as
      | SubmitChallengeResponse
      | { error?: { message?: string } }
      | null;

    if (!res.ok) {
      const msg =
        body && "error" in body
          ? body.error?.message
          : "Không thể nộp hồ sơ.";
      throw new Error(msg ?? "Không thể nộp hồ sơ.");
    }
    await refresh();
    return body as SubmitChallengeResponse;
  };

  const recoverSubmission = async (
    receiptCode: string,
    recoverySecret: string,
  ) => {
    if (isMockMode()) {
      const current = readMockDraft();
      setDraft(current);
      return current;
    }
    const res = await fetch("/api/challenge/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        receipt_code: receiptCode,
        recovery_secret: recoverySecret,
      }),
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      throw new Error(errBody?.error?.message ?? "Không thể khôi phục hồ sơ.");
    }
    const data = (await res.json()) as { draft: ChallengeDraftState };
    setDraft(data.draft);
    return data.draft;
  };

  const endSession = async () => {
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(MOCK_DRAFT_STORAGE_KEY);
        window.sessionStorage.removeItem("wl_m02_receipt_preview");
        window.sessionStorage.removeItem("wl_m03_receipt_preview");
      } catch {
        // ignore
      }
    }
    if (!isMockMode()) {
      await fetch("/api/challenge/draft", { method: "DELETE" });
    }
    await refresh();
  };

  return {
    draft,
    loading,
    error,
    refresh,
    setElective,
    recordCompletion,
    uploadEvidence,
    removeEvidence,
    submitChallenge,
    recoverSubmission,
    endSession,
  };
}
