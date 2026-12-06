"use client";

import { Flag, Heart } from "lucide-react";
import { motion } from "motion/react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { Card } from "@/components/ui";
import type { PublicWishItem, WishId } from "@/shared/contracts";

export interface WishCardProps {
  wish: PublicWishItem;
  likePending: boolean;
  onToggleLike: (wishId: WishId) => void;
  onReport: (wish: PublicWishItem) => void;
}

function formatIdentity(
  nickname: string,
  realName: string | null,
  revealed: boolean
): string {
  if (revealed && realName) {
    return `${nickname} (${realName})`;
  }
  return nickname;
}

export function WishCard({
  wish,
  likePending,
  onToggleLike,
  onReport,
}: WishCardProps) {
  const { t } = useLanguage();

  const senderDisplay = formatIdentity(
    wish.sender_nickname,
    wish.sender_real_name,
    wish.revealed
  );
  const recipientDisplay = formatIdentity(
    wish.recipient_nickname,
    wish.recipient_real_name,
    wish.revealed
  );

  return (
    <Card as="article" className="flex h-full flex-col justify-between gap-4">
      <div className="space-y-3">
        <div className="space-y-1">
          <p className="text-xs font-medium text-ink-muted">
            {t.wall.toPrefix}: {recipientDisplay}
          </p>
          <h2 className="font-heading text-lg font-bold leading-snug text-ink">
            {wish.title}
          </h2>
        </div>

        <p className="whitespace-pre-line text-sm leading-relaxed text-ink">
          {wish.message}
        </p>
      </div>

      <div className="space-y-3 border-t border-border/80 pt-3">
        <div className="space-y-0.5 text-xs text-ink-muted">
          <p>
            _ {t.wall.fromPrefix}: {senderDisplay}
          </p>
          {!wish.revealed ? (
            <p className="text-[11px]">{t.wall.secretIdentityNote}</p>
          ) : wish.recipient_real_name === null ? (
            <p className="text-[11px]">{t.wall.unverifiedRecipientNote}</p>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-2">
          <motion.button
            type="button"
            disabled={likePending}
            aria-pressed={wish.liked}
            aria-label={wish.liked ? t.wall.unlikeLabel : t.wall.likeLabel}
            whileTap={{ scale: 0.92 }}
            onClick={() => onToggleLike(wish.id)}
            className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
              wish.liked
                ? "border-primary bg-primary text-on-primary"
                : "border-border bg-page text-accent hover:bg-card-strong/40"
            }`}
          >
            <Heart
              className="size-4"
              fill={wish.liked ? "currentColor" : "none"}
              aria-hidden="true"
            />
            <span className="tabular-nums">{wish.like_count}</span>
          </motion.button>

          <button
            type="button"
            onClick={() => onReport(wish)}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] px-2.5 py-1.5 text-xs font-semibold text-ink-muted transition-colors hover:bg-page/60 hover:text-accent"
          >
            <Flag className="size-3.5" aria-hidden="true" />
            <span>{t.wall.reportLabel}</span>
          </button>
        </div>
      </div>
    </Card>
  );
}
