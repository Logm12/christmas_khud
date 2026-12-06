"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Container } from "@/components/layout/Container";
import { useLanguage } from "@/components/providers/LanguageProvider";
import {
  Button,
  Card,
  ErrorState,
  Modal,
  Skeleton,
} from "@/components/ui";
import {
  getLocalizedApiErrorMessage,
  type AdminReportModerationAction,
  type AdminWishItem,
  type AdminWishModerationAction,
  type WishId,
} from "@/shared/contracts";
import { AdminHeader } from "./AdminHeader";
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

type PendingDestructiveAction =
  | {
      kind: "wish";
      wishId: WishId;
      action: Extract<AdminWishModerationAction, "reject" | "hide" | "delete">;
    }
  | {
      kind: "report";
      wishId: WishId;
      action: Extract<AdminReportModerationAction, "hide" | "delete">;
    };

export function AdminDashboardView() {
  const router = useRouter();
  const { locale, t } = useLanguage();
  const session = useAdminSession();
  const mod = useAdminModeration(session.authenticated);

  const [loggingOut, setLoggingOut] = useState(false);
  const [confirmAction, setConfirmAction] =
    useState<PendingDestructiveAction | null>(null);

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

  const renderWishMeta = (wish: AdminWishItem) => (
    <div className="space-y-1 rounded-[var(--radius-control)] border border-border/80 bg-page/70 p-3 text-xs text-ink">
      <p>
        <span className="font-semibold">{t.admin.senderLabel}:</span>{" "}
        {wish.sender_nickname} ({wish.sender_real_name}) ·{" "}
        <span className="text-ink-muted">
          {wish.sender_consent_reveal
            ? t.admin.senderConsentYes
            : t.admin.senderConsentNo}
        </span>
      </p>
      <p>
        <span className="font-semibold">{t.admin.recipientLabel}:</span>{" "}
        {wish.recipient_nickname} ({wish.recipient_real_name}) ·{" "}
        <span className="text-ink-muted">
          {wish.has_recipient_email
            ? t.admin.emailProvided
            : t.admin.emailNotProvided}
        </span>
      </p>
      <p>
        <span className="inline-flex items-center rounded bg-card-strong/70 px-2 py-0.5 font-semibold text-ink">
          {t.admin.consentLabels[wish.recipient_consent_status]}
        </span>
      </p>
    </div>
  );

  return (
    <>
      <AdminHeader
        authenticated={session.authenticated}
        loggingOut={loggingOut}
        onLogout={() => void handleLogout()}
      />

      <main className="flex-1 py-8 sm:py-10">
        <Container className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="font-heading text-3xl font-black text-ink sm:text-4xl">
              {t.admin.dashboardTitle}
            </h1>
          </div>

          {/* Primary segmented tabs */}
          <div
            role="tablist"
            aria-label={t.admin.dashboardTitle}
            className="inline-flex rounded-[var(--radius-control)] border border-border bg-card p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mod.tab === "wishes"}
              onClick={() => mod.setTab("wishes")}
              className={`min-h-11 cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-4 text-sm font-semibold transition-colors ${
                mod.tab === "wishes"
                  ? "bg-primary text-on-primary"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {t.admin.tabWishes}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mod.tab === "reports"}
              onClick={() => mod.setTab("reports")}
              className={`min-h-11 cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-4 text-sm font-semibold transition-colors ${
                mod.tab === "reports"
                  ? "bg-primary text-on-primary"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {t.admin.tabReports}
            </button>
          </div>

          {/* Status filters for wishes tab */}
          {mod.tab === "wishes" ? (
            <div className="flex flex-wrap gap-2">
              {WISH_FILTERS.map((status) => (
                <Button
                  key={status}
                  size="sm"
                  variant={mod.statusFilter === status ? "primary" : "secondary"}
                  onClick={() => mod.setStatusFilter(status)}
                >
                  {t.admin.statusLabels[status]}
                </Button>
              ))}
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
                {mod.wishes.map((wish) => {
                  const busy = mod.busyWishId === wish.id;
                  return (
                    <Card
                      key={wish.id}
                      as="article"
                      className="flex flex-col justify-between gap-4 border border-border"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <h2 className="font-heading text-lg font-bold text-ink">
                            {wish.title}
                          </h2>
                          {wish.status !== "deleted" ? (
                            <span className="shrink-0 rounded bg-page px-2 py-0.5 text-xs font-semibold text-accent">
                              {t.admin.statusLabels[wish.status]}
                            </span>
                          ) : null}
                        </div>

                        <p className="whitespace-pre-line text-sm text-ink">
                          {wish.message}
                        </p>

                        {renderWishMeta(wish)}
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1">
                        {(wish.status === "pending" ||
                          wish.status === "hidden") && (
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={busy}
                            onClick={() =>
                              void mod.moderateWish(wish.id, "approve")
                            }
                          >
                            {t.admin.actions.approve}
                          </Button>
                        )}
                        {wish.status === "pending" && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={busy}
                            onClick={() =>
                              setConfirmAction({
                                kind: "wish",
                                wishId: wish.id,
                                action: "reject",
                              })
                            }
                          >
                            {t.admin.actions.reject}
                          </Button>
                        )}
                        {wish.status === "approved" && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={busy}
                            onClick={() =>
                              setConfirmAction({
                                kind: "wish",
                                wishId: wish.id,
                                action: "hide",
                              })
                            }
                          >
                            {t.admin.actions.hide}
                          </Button>
                        )}
                        {wish.status !== "deleted" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            onClick={() =>
                              setConfirmAction({
                                kind: "wish",
                                wishId: wish.id,
                                action: "delete",
                              })
                            }
                          >
                            {t.admin.actions.delete}
                          </Button>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            )
          ) : mod.reports.length === 0 ? (
            <Card className="border border-border bg-page py-10 text-center text-sm text-ink-muted">
              {t.admin.emptyReports}
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {mod.reports.map(({ wish, reports }) => {
                const busy = mod.busyWishId === wish.id;
                return (
                  <Card
                    key={wish.id}
                    as="article"
                    className="flex flex-col justify-between gap-4 border border-border"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <h2 className="font-heading text-lg font-bold text-ink">
                          {wish.title}
                        </h2>
                        <span className="shrink-0 rounded bg-page px-2 py-0.5 text-xs font-semibold text-error">
                          {reports.length} {t.admin.reportCountLabel}
                        </span>
                      </div>

                      <p className="whitespace-pre-line text-sm text-ink">
                        {wish.message}
                      </p>

                      {renderWishMeta(wish)}

                      <ul className="space-y-1.5 rounded-[var(--radius-control)] border border-error/30 bg-page/70 p-3 text-xs text-ink">
                        {reports.map((rep) => (
                          <li key={rep.id}>
                            <span className="font-semibold text-error">
                              {t.admin.reportReasonPrefix}:{" "}
                              {t.report.reasons[rep.reason]}
                            </span>
                            {rep.details ? ` — ${rep.details}` : ""}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={busy}
                        onClick={() =>
                          void mod.moderateReports(wish.id, "retain")
                        }
                      >
                        {t.admin.actions.retain}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busy}
                        onClick={() =>
                          setConfirmAction({
                            kind: "report",
                            wishId: wish.id,
                            action: "hide",
                          })
                        }
                      >
                        {t.admin.actions.hide}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() =>
                          setConfirmAction({
                            kind: "report",
                            wishId: wish.id,
                            action: "delete",
                          })
                        }
                      >
                        {t.admin.actions.delete}
                      </Button>
                    </div>
                  </Card>
                );
              })}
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
                } else {
                  void mod.moderateReports(pending.wishId, pending.action);
                }
              }}
            >
              {t.admin.confirmSubmit}
            </Button>
          </>
        }
      >
        <p>
          {confirmAction ? t.admin.confirmBody[confirmAction.action] : null}
        </p>
      </Modal>
    </>
  );
}
