"use client";

import { useLanguage } from "@/components/providers/LanguageProvider";
import { Button, Card, Skeleton } from "@/components/ui";
import { getLocalizedApiErrorMessage } from "@/shared/contracts";
import type { UseCampaignConfigResult } from "@/components/features/campaign/useCampaignConfig";

export interface CountdownTimerProps {
  campaign: UseCampaignConfigResult;
}

function padTwo(value: number): string {
  return String(value).padStart(2, "0");
}

export function CountdownTimer({ campaign }: CountdownTimerProps) {
  const { locale, t } = useLanguage();
  const { loading, error, retry, countdown, isRevealed } = campaign;

  if (loading) {
    return (
      <Card
        aria-busy="true"
        aria-label={t.countdown.loading}
        className="border border-border bg-card/80"
      >
        <div className="space-y-3">
          <Skeleton className="h-4 w-56" />
          <div className="grid grid-cols-4 gap-2 sm:gap-3">
            <Skeleton className="h-16 w-full rounded-[var(--radius-control)]" />
            <Skeleton className="h-16 w-full rounded-[var(--radius-control)]" />
            <Skeleton className="h-16 w-full rounded-[var(--radius-control)]" />
            <Skeleton className="h-16 w-full rounded-[var(--radius-control)]" />
          </div>
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card
        role="alert"
        className="flex flex-col gap-3 border border-error/40 bg-card/80 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="space-y-1">
          <p className="font-heading text-sm font-bold text-ink">
            {t.countdown.errorMessage}
          </p>
          <p className="text-xs text-ink-muted">
            {getLocalizedApiErrorMessage(error, locale)}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={retry}>
          {t.ui.retry}
        </Button>
      </Card>
    );
  }

  if (isRevealed) {
    return (
      <Card className="space-y-2 border border-border bg-card">
        <p className="font-heading text-lg font-bold text-ink">
          {t.countdown.completedTitle}
        </p>
        <p className="text-sm text-ink-muted">{t.countdown.completedBody}</p>
      </Card>
    );
  }

  const parts = countdown ?? {
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isCompleted: false,
  };

  const units = [
    { label: t.countdown.days, value: padTwo(parts.days) },
    { label: t.countdown.hours, value: padTwo(parts.hours) },
    { label: t.countdown.minutes, value: padTwo(parts.minutes) },
    { label: t.countdown.seconds, value: padTwo(parts.seconds) },
  ];

  return (
    <Card className="space-y-4 border border-border bg-card/90">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h2 className="font-heading text-base font-bold text-ink">
          {t.countdown.heading}
        </h2>
        <p className="text-xs text-ink-muted">{t.countdown.targetNote}</p>
      </div>

      <div
        className="grid grid-cols-4 gap-2 sm:gap-3"
        aria-label={t.countdown.heading}
      >
        {units.map((unit) => (
          <div
            key={unit.label}
            className="flex flex-col items-center justify-center rounded-[var(--radius-control)] border border-border bg-page px-2 py-3 text-center"
          >
            <span className="font-heading text-2xl font-black tabular-nums text-ink sm:text-3xl">
              {unit.value}
            </span>
            <span className="mt-0.5 text-[11px] font-medium text-ink-muted sm:text-xs">
              {unit.label}
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}
