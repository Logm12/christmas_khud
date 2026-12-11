"use client";

import { AlertTriangle, Download, Eye, Search } from "lucide-react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import {
  Button,
  Card,
  Checkbox,
  ErrorState,
  Input,
  Skeleton,
} from "@/components/ui";
import { AdminSubmissionDetailModal } from "./AdminSubmissionDetailModal";
import { useAdminSubmissions } from "./useAdminSubmissions";

const STATUS_FILTERS = [
  "ALL",
  "SUBMITTED",
  "APPROVED",
  "NEEDS_REVISION",
  "REJECTED",
] as const;

export function AdminSubmissionsPanel({ enabled }: { enabled: boolean }) {
  const { t } = useLanguage();
  const subs = useAdminSubmissions(enabled);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-full max-w-sm">
          <Input
            id="admin-submissions-search"
            label={t.admin.submissions.searchPlaceholder}
            value={subs.search}
            onChange={(e) => subs.setSearch(e.target.value)}
            placeholder="MSSV / Họ tên / WL26-..."
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Checkbox
            id="admin-duplicates-only"
            label={t.admin.submissions.duplicatesOnlyLabel}
            checked={subs.duplicatesOnly}
            onChange={(e) => subs.setDuplicatesOnly(e.target.checked)}
          />
          <a
            href={subs.exportCsvUrl}
            download="winter-lights-2026-submissions.csv"
            className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] border border-border bg-card px-4 py-2 text-xs font-bold text-accent transition-colors hover:bg-page"
          >
            <Download className="size-4" aria-hidden="true" />
            <span>{t.admin.submissions.exportCsvButton}</span>
          </a>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((status) => (
          <Button
            key={status}
            size="sm"
            variant={subs.statusFilter === status ? "primary" : "secondary"}
            onClick={() => subs.setStatusFilter(status)}
          >
            {status === "ALL"
              ? t.admin.submissions.statusAll
              : t.admin.submissions.statusLabels[status]}
          </Button>
        ))}
      </div>

      {subs.loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-36 w-full rounded-[var(--radius-card)]" />
          <Skeleton className="h-36 w-full rounded-[var(--radius-card)]" />
        </div>
      ) : subs.error ? (
        <ErrorState
          description={subs.error}
          onRetry={() => void subs.refresh()}
        />
      ) : subs.items.length === 0 ? (
        <Card className="border border-border bg-page py-10 text-center text-sm text-ink-muted">
          <Search className="mx-auto mb-2 size-5 opacity-60" aria-hidden="true" />
          {t.admin.submissions.emptyList}
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {subs.items.map((item) => (
            <Card
              key={item.id}
              className="flex flex-col justify-between gap-3 border border-border bg-page"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <code className="font-mono text-xs font-bold text-accent">
                    {item.receipt_code}
                  </code>
                  <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-bold text-ink">
                    {t.admin.submissions.statusLabels[item.status]}
                  </span>
                </div>
                <p className="font-heading text-base font-bold text-ink">
                  {item.full_name}
                </p>
                <p className="text-xs text-ink-muted">
                  MSSV: <code className="font-mono">{item.mssv}</code> ·{" "}
                  {item.class_name} · {item.selected_elective}
                </p>

                {item.has_duplicate_flag ? (
                  <p className="inline-flex items-center gap-1 rounded bg-error/10 px-2 py-0.5 text-[11px] font-bold text-error">
                    <AlertTriangle className="size-3" aria-hidden="true" />
                    <span>{t.admin.submissions.duplicateFlagBadge}</span>
                  </p>
                ) : null}
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
                <span className="text-[11px] font-medium text-ink-muted">
                  {item.identity_verification === "verified_by_btc"
                    ? t.admin.submissions.verifiedBadge
                    : t.admin.submissions.unverifiedBadge}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  loading={subs.detailLoading}
                  onClick={() => void subs.openDetail(item.id)}
                >
                  <Eye className="size-3.5" aria-hidden="true" />
                  <span>{item.receipt_code}</span>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <AdminSubmissionDetailModal
        detail={subs.selectedDetail}
        busy={subs.reviewBusy}
        onClose={() => subs.setSelectedDetail(null)}
        onReview={subs.submitReview}
      />
    </div>
  );
}
