"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  AdminSubmissionDetail,
  AdminSubmissionListItem,
  AdminSubmissionReviewRequest,
} from "@/shared/contracts";

export function useAdminSubmissions(enabled: boolean) {
  const [items, setItems] = useState<AdminSubmissionListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [duplicatesOnly, setDuplicatesOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedDetail, setSelectedDetail] =
    useState<AdminSubmissionDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [reviewBusy, setReviewBusy] = useState(false);

  const fetchSubmissions = useCallback(async () => {
    const qs = new URLSearchParams();
    if (statusFilter !== "ALL") qs.set("status", statusFilter);
    if (search.trim()) qs.set("search", search.trim());
    if (duplicatesOnly) qs.set("duplicatesOnly", "true");
    qs.set("page", "1");
    qs.set("pageSize", "30");

    const res = await fetch(`/api/admin/submissions?${qs.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      throw new Error(body?.error?.message ?? "Không thể tải danh sách hồ sơ.");
    }
    return (await res.json()) as {
      items: AdminSubmissionListItem[];
      total: number;
    };
  }, [duplicatesOnly, search, statusFilter]);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchSubmissions();
      setItems(data.items);
      setTotal(data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi kết nối.");
    } finally {
      setLoading(false);
    }
  }, [enabled, fetchSubmissions]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetchSubmissions()
      .then((data) => {
        if (cancelled) return;
        setItems(data.items);
        setTotal(data.total);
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
  }, [enabled, fetchSubmissions]);

  const openDetail = async (id: string) => {
    setDetailLoading(true);
    try {
      const res = await fetch(
        `/api/admin/submissions/${encodeURIComponent(id)}`,
        { cache: "no-store" },
      );
      if (!res.ok) throw new Error("Không tải được chi tiết hồ sơ.");
      const detail = (await res.json()) as AdminSubmissionDetail;
      setSelectedDetail(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải chi tiết.");
    } finally {
      setDetailLoading(false);
    }
  };

  const submitReview = async (
    id: string,
    payload: AdminSubmissionReviewRequest,
  ): Promise<AdminSubmissionDetail> => {
    setReviewBusy(true);
    try {
      const res = await fetch(
        `/api/admin/submissions/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const body = (await res.json().catch(() => null)) as
        | AdminSubmissionDetail
        | { error?: { message?: string } }
        | null;
      if (!res.ok) {
        const msg =
          body && "error" in body
            ? body.error?.message
            : "Không thể lưu quyết định xét duyệt.";
        throw new Error(msg ?? "Không thể lưu quyết định xét duyệt.");
      }
      const updated = body as AdminSubmissionDetail;
      setSelectedDetail(updated);
      await refresh();
      return updated;
    } finally {
      setReviewBusy(false);
    }
  };

  const exportCsvUrl = `/api/admin/submissions/export?status=${encodeURIComponent(
    statusFilter === "ALL" ? "APPROVED" : statusFilter,
  )}&verifiedOnly=${statusFilter === "ALL" ? "true" : "false"}`;

  return {
    items,
    total,
    statusFilter,
    setStatusFilter,
    search,
    setSearch,
    duplicatesOnly,
    setDuplicatesOnly,
    loading,
    error,
    refresh,
    selectedDetail,
    setSelectedDetail,
    detailLoading,
    reviewBusy,
    openDetail,
    submitReview,
    exportCsvUrl,
  };
}
