"use client";

import { useLanguage } from "@/components/providers/LanguageProvider";
import { Button, Card } from "@/components/ui";
import type {
  AdminReportGroup,
  AdminReportModerationAction,
  WishId,
} from "@/shared/contracts";
import { AdminWishMeta } from "./AdminWishMeta";

export interface AdminReportCardProps {
  group: AdminReportGroup;
  busy: boolean;
  onRetain: (wishId: WishId) => void;
  onRequestDestructive: (
    wishId: WishId,
    action: Extract<AdminReportModerationAction, "hide" | "delete">
  ) => void;
}

export function AdminReportCard({
  group,
  busy,
  onRetain,
  onRequestDestructive,
}: AdminReportCardProps) {
  const { t } = useLanguage();
  const { wish, reports } = group;

  return (
    <Card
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

        <p className="whitespace-pre-line text-sm text-ink">{wish.message}</p>

        <AdminWishMeta wish={wish} />

        <ul className="space-y-1.5 rounded-[var(--radius-control)] border border-error/30 bg-page/70 p-3 text-xs text-ink">
          {reports.map((rep) => (
            <li key={rep.id}>
              <span className="font-semibold text-error">
                {t.admin.reportReasonPrefix}: {t.report.reasons[rep.reason]}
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
          onClick={() => onRetain(wish.id)}
        >
          {t.admin.actions.retain}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={busy}
          onClick={() => onRequestDestructive(wish.id, "hide")}
        >
          {t.admin.actions.hide}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={busy}
          onClick={() => onRequestDestructive(wish.id, "delete")}
        >
          {t.admin.actions.delete}
        </Button>
      </div>
    </Card>
  );
}
