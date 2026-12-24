"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck, Mail, Send, XCircle } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { Button, Card, ErrorState, Modal, Skeleton } from "@/components/ui";
import {
  getLocalizedApiErrorMessage,
  type AdminBulkEmailKind,
  type AdminReportModerationAction,
  type AdminWishBulkModerationAction,
  type AdminWishModerationAction,
  type WishId,
} from "@/shared/contracts";
import { AdminHeader } from "./AdminHeader";
import { AdminReportCard } from "./AdminReportCard";
import { AdminSubmissionsPanel } from "./AdminSubmissionsPanel";
import { AdminWishCard } from "./AdminWishCard";
import {
  useAdminModeration,
  type AdminWishFilter,
} from "./useAdminModeration";
import { useAdminSession } from "./useAdminSession";

const WISH_FILTERS: readonly AdminWishFilter[] = [
  "pending",
  "approved",
  "hidden",
  "rejected",
];

type PendingConfirmAction =
  | {
      kind: "wish";
      wishId: WishId;
      action: Extract<AdminWishModerationAction, "reject" | "hide" | "delete">;
    }
  | {
      kind: "report";
      wishId: WishId;
      action: Extract<AdminReportModerationAction, "hide" | "delete">;
    }
  | {
      kind: "bulk-wish";
      action: AdminWishBulkModerationAction;
    }
  | {
      kind: "bulk-email";
      emailKind: AdminBulkEmailKind;
    };

export function AdminDashboardView() {
  const router = useRouter();
  const { locale, t } = useLanguage();
  const session = useAdminSession();
  const mod = useAdminModeration(session.authenticated);

  const [loggingOut, setLoggingOut] = useState(false);
  const [viewMode, setViewMode] = useState<"moderation" | "submissions">(
    "moderation",
  );
  const [confirmAction, setConfirmAction] =
    useState<PendingConfirmAction | null>(null);

  useEffect(() => {
    if (!session.loading && !session.authenticated) {
      router.replace("/admin/login");
    }
  }, [router, session.authenticated, session.loading]);

  const handleLogout = async () => {
    setLoggingOut(true);
    await session.logout();
    router.replace("/admin/login");
  };

  if (session.loading || !session.authenticated) {
    return (
      <>
        <AdminHeader />
        <main className="flex-1 py-10">
          <Container className="space-y-4">
            <Skeleton className="h-9 w-64" />
            <Skeleton className="h-32 w-full" />
          </Container>
        </main>
      </>
    );
  }

  return (
    <>
      <AdminHeader
        authenticated={session.authenticated}
        loggingOut={loggingOut}
        onLogout={() => void handleLogout()}
      />

      <main className="flex-1 py-8 sm:py-10">
        <Container className="space-y-6">
          <h1 className="font-heading text-3xl font-black text-ink sm:text-4xl">
            {t.admin.dashboardTitle}
          </h1>

          {/* Primary segmented tabs */}
          <div
            role="tablist"
            aria-label={t.admin.dashboardTitle}
            className="inline-flex flex-wrap rounded-[var(--radius-control)] border border-border bg-card p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "moderation" && mod.tab === "wishes"}
              onClick={() => {
                setViewMode("moderation");
                mod.setTab("wishes");
              }}
              className={`min-h-11 cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-4 text-sm font-semibold transition-colors ${
                viewMode === "moderation" && mod.tab === "wishes"
                  ? "bg-primary text-on-primary"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {t.admin.tabWishes}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "moderation" && mod.tab === "reports"}
              onClick={() => {
                setViewMode("moderation");
                mod.setTab("reports");
              }}
              className={`min-h-11 cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-4 text-sm font-semibold transition-colors ${
                viewMode === "moderation" && mod.tab === "reports"
                  ? "bg-primary text-on-primary"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {t.admin.tabReports}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "submissions"}
              onClick={() => setViewMode("submissions")}
              className={`min-h-11 cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-4 text-sm font-semibold transition-colors ${
                viewMode === "submissions"
                  ? "bg-primary text-on-primary"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {t.admin.tabSubmissions}
            </button>
          </div>

          {viewMode === "submissions" ? (
            <AdminSubmissionsPanel enabled={session.authenticated} />
          ) : (
            <>
              {mod.tab === "wishes" ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {WISH_FILTERS.map((status) => (
                  <Button
                    key={status}
                    size="sm"
                    variant={mod.statusFilter === status ? "primary" : "secondary"}
                    disabled={mod.bulkAction !== null || mod.bulkEmailKind !== null}
                    onClick={() => mod.setStatusFilter(status)}
                  >
                    {t.admin.statusLabels[status]}
                  </Button>
                ))}
              </div>
              {mod.statusFilter === "pending" ? (
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    loading={mod.bulkAction === "approve"}
                    disabled={
                      mod.loading ||
                      mod.wishes.length === 0 ||
                      mod.busyWishId !== null ||
                      mod.bulkEmailKind !== null ||
                      (mod.bulkAction !== null && mod.bulkAction !== "approve")
                    }
                    onClick={() =>
                      setConfirmAction({ kind: "bulk-wish", action: "approve" })
                    }
                  >
                    <CheckCheck className="size-4 shrink-0" aria-hidden="true" />
                    <span>{t.admin.actions.approveAll}</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={mod.bulkAction === "reject"}
                    disabled={
                      mod.loading ||
                      mod.wishes.length === 0 ||
                      mod.busyWishId !== null ||
                      mod.bulkEmailKind !== null ||
                      (mod.bulkAction !== null && mod.bulkAction !== "reject")
                    }
                    onClick={() =>
                      setConfirmAction({ kind: "bulk-wish", action: "reject" })
                    }
                  >
                    <XCircle className="size-4 shrink-0" aria-hidden="true" />
                    <span>{t.admin.actions.rejectAll}</span>
                  </Button>
                </div>
              ) : mod.statusFilter === "approved" ? (
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={mod.bulkEmailKind === "resend_consent"}
                    disabled={
                      mod.loading ||
                      mod.wishes.length === 0 ||
                      mod.busyWishId !== null ||
                      mod.bulkAction !== null ||
                      (mod.bulkEmailKind !== null &&
                        mod.bulkEmailKind !== "resend_consent")
                    }
                    onClick={() =>
                      setConfirmAction({
                        kind: "bulk-email",
                        emailKind: "resend_consent",
                      })
                    }
                  >
                    <Mail className="size-4 shrink-0" aria-hidden="true" />
                    <span>{t.admin.actions.resendConsentAll}</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    loading={mod.bulkEmailKind === "reveal_notification"}
                    disabled={
                      mod.loading ||
                      mod.wishes.length === 0 ||
                      mod.busyWishId !== null ||
                      mod.bulkAction !== null ||
                      (mod.bulkEmailKind !== null &&
                        mod.bulkEmailKind !== "reveal_notification")
                    }
                    onClick={() =>
                      setConfirmAction({
                        kind: "bulk-email",
                        emailKind: "reveal_notification",
                      })
                    }
                  >
                    <Send className="size-4 shrink-0" aria-hidden="true" />
                    <span>{t.admin.actions.sendRevealAll}</span>
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}

          {mod.loading ? (
            <div className="grid gap-4 md:grid-cols-2">
              <Skeleton className="h-52 w-full rounded-[var(--radius-card)]" />
              <Skeleton className="h-52 w-full rounded-[var(--radius-card)]" />
            </div>
          ) : mod.error ? (
            <ErrorState
              description={getLocalizedApiErrorMessage(mod.error, locale)}
              onRetry={() => void mod.refresh()}
            />
          ) : mod.tab === "wishes" ? (
            mod.wishes.length === 0 ? (
              <Card className="border border-border bg-page py-10 text-center text-sm text-ink-muted">
                {t.admin.emptyWishes}
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {mod.wishes.map((wish) => (
                  <AdminWishCard
                    key={wish.id}
                    wish={wish}
                    busy={
                      mod.busyWishId === wish.id ||
                      mod.bulkAction !== null ||
                      mod.bulkEmailKind !== null
                    }
                    onApprove={(id) => void mod.moderateWish(id, "approve")}
                    onResendConsent={(id) => void mod.resendConsent(id)}
                    onRequestDestructive={(wishId, action) =>
                      setConfirmAction({ kind: "wish", wishId, action })
                    }
                  />
                ))}
              </div>
            )
          ) : mod.reports.length === 0 ? (
            <Card className="border border-border bg-page py-10 text-center text-sm text-ink-muted">
              {t.admin.emptyReports}
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {mod.reports.map((group) => (
                <AdminReportCard
                  key={group.wish.id}
                  group={group}
                  busy={mod.busyWishId === group.wish.id}
                  onRetain={(id) => void mod.moderateReports(id, "retain")}
                  onRequestDestructive={(wishId, action) =>
                    setConfirmAction({ kind: "report", wishId, action })
                  }
                />
              ))}
            </div>
          )}

          {mod.hasMore ? (
            <div className="flex justify-center pt-2">
              <Button
                variant="secondary"
                loading={mod.loadingMore}
                onClick={() => void mod.loadMore()}
              >
                {t.admin.loadMore}
              </Button>
            </div>
          ) : null}
            </>
          )}
        </Container>
      </main>

      <Modal
        open={confirmAction !== null}
        onClose={() => setConfirmAction(null)}
        title={t.admin.confirmTitle}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmAction(null)}>
              {t.admin.confirmCancel}
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                if (!confirmAction) return;
                const pending = confirmAction;
                setConfirmAction(null);
                if (pending.kind === "wish") {
                  void mod.moderateWish(pending.wishId, pending.action);
                } else if (pending.kind === "report") {
                  void mod.moderateReports(pending.wishId, pending.action);
                } else if (pending.kind === "bulk-wish") {
                  void mod.bulkModeratePendingWishes(pending.action);
                } else {
                  void mod.sendBulkEmails(pending.emailKind);
                }
              }}
            >
              {t.admin.confirmSubmit}
            </Button>
          </>
        }
      >
        <p>
          {confirmAction
            ? confirmAction.kind === "bulk-wish"
              ? t.admin.confirmBody[
                  confirmAction.action === "approve"
                    ? "approveAll"
                    : "rejectAll"
                ]
              : confirmAction.kind === "bulk-email"
                ? t.admin.confirmBody[
                    confirmAction.emailKind === "resend_consent"
                      ? "resendConsentAll"
                      : "sendRevealAll"
                  ]
                : t.admin.confirmBody[confirmAction.action]
            : null}
        </p>
      </Modal>
    </>
  );
}
