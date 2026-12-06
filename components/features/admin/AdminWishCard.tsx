"use client";

import { useLanguage } from "@/components/providers/LanguageProvider";
import { Button, Card } from "@/components/ui";
import type {
  AdminWishItem,
  AdminWishModerationAction,
  WishId,
} from "@/shared/contracts";
import { AdminWishMeta } from "./AdminWishMeta";

export interface AdminWishCardProps {
  wish: AdminWishItem;
  busy: boolean;
  onApprove: (wishId: WishId) => void;
  onResendConsent?: (wishId: WishId) => void;
  onRequestDestructive: (
    wishId: WishId,
    action: Extract<AdminWishModerationAction, "reject" | "hide" | "delete">
  ) => void;
}

export function AdminWishCard({
  wish,
  busy,
  onApprove,
  onResendConsent,
  onRequestDestructive,
}: AdminWishCardProps) {
  const { t } = useLanguage();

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
          {wish.status !== "deleted" ? (
            <span className="shrink-0 rounded bg-page px-2 py-0.5 text-xs font-semibold text-accent">
              {t.admin.statusLabels[wish.status]}
            </span>
          ) : null}
        </div>

        <p className="whitespace-pre-line text-sm text-ink">{wish.message}</p>

        <AdminWishMeta wish={wish} />
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        {(wish.status === "pending" || wish.status === "hidden") && (
          <Button
            size="sm"
            variant="primary"
            disabled={busy}
            onClick={() => onApprove(wish.id)}
          >
            {t.admin.actions.approve}
          </Button>
        )}
        {wish.status === "pending" && (
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => onRequestDestructive(wish.id, "reject")}
          >
            {t.admin.actions.reject}
          </Button>
        )}
        {wish.status === "approved" && (
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => onRequestDestructive(wish.id, "hide")}
          >
            {t.admin.actions.hide}
          </Button>
        )}
        {wish.status === "approved" &&
          wish.has_recipient_email &&
          wish.recipient_consent_status === "pending" &&
          onResendConsent && (
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => onResendConsent(wish.id)}
            >
              {t.admin.actions.resendConsent}
            </Button>
          )}
        {wish.status !== "deleted" && (
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => onRequestDestructive(wish.id, "delete")}
          >
            {t.admin.actions.delete}
          </Button>
        )}
      </div>
    </Card>
  );
}
