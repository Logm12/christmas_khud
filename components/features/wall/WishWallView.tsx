"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { GarlandDecor } from "@/components/effects/GarlandDecor";
import { useCampaignConfig } from "@/components/features/campaign/useCampaignConfig";
import { Container } from "@/components/layout/Container";
import { useLanguage } from "@/components/providers/LanguageProvider";
import {
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  Skeleton,
} from "@/components/ui";
import { getLocalizedApiErrorMessage, type PublicWishItem } from "@/shared/contracts";
import { ReportModal } from "./ReportModal";
import { WishCard } from "./WishCard";
import { useWishWall } from "./useWishWall";

export function WishWallView() {
  const { locale, t } = useLanguage();
  const campaign = useCampaignConfig();
  const wall = useWishWall(campaign.isRevealed);

  const [reportTarget, setReportTarget] = useState<PublicWishItem | null>(null);

  return (
    <div className="flex flex-1 flex-col pb-12 sm:pb-16">
      <div className="overflow-hidden">
        <Container className="flex justify-center">
          <GarlandDecor className="w-full max-w-2xl" />
        </Container>
      </div>

      <Container className="space-y-6 pt-3 sm:space-y-8 sm:pt-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent underline-offset-4 hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>{t.wall.backHome}</span>
          </Link>

          <ButtonLink href="/send" variant="primary">
            {t.wall.sendCta}
          </ButtonLink>
        </div>

        <header className="space-y-3">
          <h1 className="font-heading text-3xl font-black text-ink sm:text-5xl">
            {t.wall.pageTitle}
          </h1>
          <p className="max-w-2xl rounded-[var(--radius-control)] border border-border bg-card/60 px-4 py-2.5 text-sm text-ink">
            {campaign.isRevealed
              ? t.wall.afterRevealBanner
              : t.wall.beforeRevealBanner}
          </p>
        </header>

        {wall.loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Card key={idx} className="space-y-4">
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-4 w-1/3" />
              </Card>
            ))}
          </div>
        ) : wall.error ? (
          <ErrorState
            description={getLocalizedApiErrorMessage(wall.error, locale)}
            onRetry={() => void wall.refresh()}
          />
        ) : wall.items.length === 0 ? (
          <EmptyState
            action={
              <ButtonLink href="/send" variant="primary">
                {t.wall.emptyCta}
              </ButtonLink>
            }
          />
        ) : (
          <div className="space-y-8">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {wall.items.map((wish) => (
                <WishCard
                  key={wish.id}
                  wish={wish}
                  likePending={wall.pendingLikeIds.has(wish.id)}
                  onToggleLike={(id) => void wall.toggleLike(id)}
                  onReport={setReportTarget}
                />
              ))}
            </div>

            {wall.nextCursor ? (
              <div className="flex justify-center">
                <Button
                  variant="secondary"
                  loading={wall.loadingMore}
                  loadingLabel={t.wall.loadingMore}
                  onClick={() => void wall.loadMore()}
                >
                  {t.wall.loadMore}
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </Container>

      <ReportModal
        wish={reportTarget}
        onClose={() => setReportTarget(null)}
      />
    </div>
  );
}
