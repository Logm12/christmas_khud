"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useToast } from "@/components/ui";
import { apiClient } from "@/lib/client";
import {
  ApiError,
  WISH_LIMITS,
  getLocalizedApiErrorMessage,
  type AdminBulkEmailKind,
  type AdminReportGroup,
  type AdminReportModerationAction,
  type AdminWishBulkModerationAction,
  type AdminWishItem,
  type AdminWishModerationAction,
  type WishId,
  type WishStatus,
} from "@/shared/contracts";

export type AdminTab = "wishes" | "reports";
export type AdminWishFilter = Exclude<WishStatus, "deleted">;

export function useAdminModeration(enabled: boolean) {
  const router = useRouter();
  const { locale, t } = useLanguage();
  const { toast } = useToast();

  const [tab, setTab] = useState<AdminTab>("wishes");
  const [statusFilter, setStatusFilter] = useState<AdminWishFilter>("pending");
  const [wishes, setWishes] = useState<AdminWishItem[]>([]);
  const [wishesCursor, setWishesCursor] = useState<string | null>(null);
  const [reports, setReports] = useState<AdminReportGroup[]>([]);
  const [reportsCursor, setReportsCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [busyWishId, setBusyWishId] = useState<WishId | null>(null);
  const [bulkAction, setBulkAction] =
    useState<AdminWishBulkModerationAction | null>(null);
  const [bulkEmailKind, setBulkEmailKind] =
    useState<AdminBulkEmailKind | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const handleApiError = useCallback(
    (err: unknown, showToastMessage: boolean): ApiError => {
      const apiErr = err instanceof ApiError ? err : ApiError.fromNetwork(err);
      if (apiErr.code === "UNAUTHENTICATED") {
        toast({ message: t.admin.sessionExpired, variant: "error" });
        router.replace("/admin/login");
      } else if (showToastMessage) {
        toast({
          message: getLocalizedApiErrorMessage(apiErr, locale),
          variant: "error",
        });
      }
      return apiErr;
    },
    [locale, router, t.admin.sessionExpired, toast]
  );

  const fetchCurrent = useCallback(async () => {
    if (!enabled) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      if (tab === "wishes") {
        const res = await apiClient.adminListWishes(
          { status: statusFilter, limit: WISH_LIMITS.defaultPageLimit },
          { signal: controller.signal }
        );
        if (controller.signal.aborted) return;
        setWishes(res.items);
        setWishesCursor(res.next_cursor);
      } else {
        const res = await apiClient.adminListReports(
          { limit: WISH_LIMITS.defaultPageLimit },
          { signal: controller.signal }
        );
        if (controller.signal.aborted) return;
        setReports(res.items);
        setReportsCursor(res.next_cursor);
      }
      setLoading(false);
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      if (err instanceof ApiError && err.isAborted) return;
      const apiErr = handleApiError(err, false);
      setError(apiErr);
      setLoading(false);
    }
  }, [enabled, handleApiError, statusFilter, tab]);

  useEffect(() => {
    if (!enabled) return;
    const id = window.setTimeout(() => {
      void fetchCurrent();
    }, 0);
    return () => {
      window.clearTimeout(id);
      abortRef.current?.abort();
    };
  }, [enabled, fetchCurrent]);

  const loadMore = useCallback(async () => {
    if (!enabled || loadingMore) return;
    if (tab === "wishes" && !wishesCursor) return;
    if (tab === "reports" && !reportsCursor) return;

    setLoadingMore(true);
    try {
      if (tab === "wishes") {
        const res = await apiClient.adminListWishes({
          status: statusFilter,
          cursor: wishesCursor ?? undefined,
          limit: WISH_LIMITS.defaultPageLimit,
        });
        setWishes((prev) => [...prev, ...res.items]);
        setWishesCursor(res.next_cursor);
      } else {
        const res = await apiClient.adminListReports({
          cursor: reportsCursor ?? undefined,
          limit: WISH_LIMITS.defaultPageLimit,
        });
        setReports((prev) => [...prev, ...res.items]);
        setReportsCursor(res.next_cursor);
      }
    } catch (err: unknown) {
      handleApiError(err, true);
    } finally {
      setLoadingMore(false);
    }
  }, [
    enabled,
    handleApiError,
    loadingMore,
    reportsCursor,
    statusFilter,
    tab,
    wishesCursor,
  ]);

  const moderateWish = useCallback(
    async (wishId: WishId, action: AdminWishModerationAction) => {
      if (busyWishId || bulkAction || bulkEmailKind) return;
      setBusyWishId(wishId);
      try {
        await apiClient.adminModerateWish(wishId, { action });
        toast({ message: t.admin.actionSuccess, variant: "success" });
        await fetchCurrent();
      } catch (err: unknown) {
        const apiErr = handleApiError(err, true);
        if (apiErr.code === "CONFLICT") {
          await fetchCurrent();
        }
      } finally {
        setBusyWishId(null);
      }
    },
    [
      bulkAction,
      bulkEmailKind,
      busyWishId,
      fetchCurrent,
      handleApiError,
      t.admin.actionSuccess,
      toast,
    ]
  );

  const bulkModeratePendingWishes = useCallback(
    async (action: AdminWishBulkModerationAction) => {
      if (busyWishId || bulkAction || bulkEmailKind) return;
      setBulkAction(action);
      try {
        const res = await apiClient.adminBulkModerateWishes({ action });
        if (res.updated_count === 0) {
          toast({ message: t.admin.bulkEmptyToast, variant: "info" });
        } else if (action === "approve") {
          toast({
            message: t.admin.bulkApproveSuccess.replace(
              "{count}",
              String(res.updated_count)
            ),
            variant: "success",
          });
        } else {
          toast({
            message: t.admin.bulkRejectSuccess.replace(
              "{count}",
              String(res.updated_count)
            ),
            variant: "success",
          });
        }
        await fetchCurrent();
      } catch (err: unknown) {
        handleApiError(err, true);
      } finally {
        setBulkAction(null);
      }
    },
    [
      bulkAction,
      bulkEmailKind,
      busyWishId,
      fetchCurrent,
      handleApiError,
      t.admin.bulkApproveSuccess,
      t.admin.bulkEmptyToast,
      t.admin.bulkRejectSuccess,
      toast,
    ]
  );

  const moderateReports = useCallback(
    async (wishId: WishId, action: AdminReportModerationAction) => {
      if (busyWishId || bulkAction || bulkEmailKind) return;
      setBusyWishId(wishId);
      try {
        await apiClient.adminModerateReports(wishId, { action });
        toast({ message: t.admin.actionSuccess, variant: "success" });
        await fetchCurrent();
      } catch (err: unknown) {
        const apiErr = handleApiError(err, true);
        if (apiErr.code === "CONFLICT") {
          await fetchCurrent();
        }
      } finally {
        setBusyWishId(null);
      }
    },
    [
      bulkAction,
      bulkEmailKind,
      busyWishId,
      fetchCurrent,
      handleApiError,
      t.admin.actionSuccess,
      toast,
    ]
  );

  const resendConsent = useCallback(
    async (wishId: WishId) => {
      if (busyWishId || bulkAction || bulkEmailKind) return;
      setBusyWishId(wishId);
      try {
        const res = await apiClient.adminResendConsent(wishId);
        toast({
          message: res.skipped
            ? t.admin.resendConsentSkipped
            : t.admin.resendConsentSuccess,
          variant: res.skipped ? "info" : "success",
        });
      } catch (err: unknown) {
        const apiErr = handleApiError(err, true);
        if (apiErr.code === "CONFLICT") {
          await fetchCurrent();
        }
      } finally {
        setBusyWishId(null);
      }
    },
    [
      bulkAction,
      bulkEmailKind,
      busyWishId,
      fetchCurrent,
      handleApiError,
      t.admin.resendConsentSkipped,
      t.admin.resendConsentSuccess,
      toast,
    ]
  );

  const sendBulkEmails = useCallback(
    async (kind: AdminBulkEmailKind) => {
      if (busyWishId || bulkAction || bulkEmailKind) return;
      setBulkEmailKind(kind);
      try {
        const res = await apiClient.adminSendBulkEmails({ kind });
        if (res.eligible_count === 0) {
          toast({ message: t.admin.bulkEmailEmpty, variant: "info" });
        } else if (
          res.sent_count === 0 &&
          res.failed_count === 0 &&
          res.skipped_count > 0
        ) {
          toast({
            message: t.admin.bulkEmailSkipped.replace(
              "{count}",
              String(res.skipped_count)
            ),
            variant: "info",
          });
        } else if (res.failed_count === 0 && res.skipped_count === 0) {
          toast({
            message: t.admin.bulkEmailSuccess
              .replace("{sent}", String(res.sent_count))
              .replace("{total}", String(res.eligible_count)),
            variant: "success",
          });
        } else {
          toast({
            message: t.admin.bulkEmailPartial
              .replace("{sent}", String(res.sent_count))
              .replace("{total}", String(res.eligible_count))
              .replace("{failed}", String(res.failed_count))
              .replace("{skipped}", String(res.skipped_count)),
            variant: "info",
          });
        }
      } catch (err: unknown) {
        handleApiError(err, true);
      } finally {
        setBulkEmailKind(null);
      }
    },
    [
      bulkAction,
      bulkEmailKind,
      busyWishId,
      handleApiError,
      t.admin.bulkEmailEmpty,
      t.admin.bulkEmailPartial,
      t.admin.bulkEmailSkipped,
      t.admin.bulkEmailSuccess,
      toast,
    ]
  );

  return {
    tab,
    setTab,
    statusFilter,
    setStatusFilter,
    wishes,
    reports,
    hasMore: tab === "wishes" ? Boolean(wishesCursor) : Boolean(reportsCursor),
    loading,
    loadingMore,
    error,
    busyWishId,
    bulkAction,
    bulkEmailKind,
    refresh: fetchCurrent,
    loadMore,
    moderateWish,
    bulkModeratePendingWishes,
    moderateReports,
    resendConsent,
    sendBulkEmails,
  };
}
