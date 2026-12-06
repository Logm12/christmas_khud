"use client";

import Image from "next/image";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { ASSETS } from "@/lib/assets";
import { Button } from "./Button";

export interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
}

export function ErrorState({
  title,
  description,
  onRetry,
  retryLabel,
}: ErrorStateProps) {
  const { t } = useLanguage();

  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-4 px-4 py-10 text-center"
    >
      <Image
        src={ASSETS.illustrations.reportReceived.src}
        alt=""
        width={ASSETS.illustrations.reportReceived.width}
        height={ASSETS.illustrations.reportReceived.height}
        sizes="144px"
        className="wl-decor-lift h-auto w-36 max-w-full select-none object-contain"
        aria-hidden="true"
      />
      <div className="max-w-sm space-y-1.5">
        <h3 className="font-heading text-xl font-bold text-ink">
          {title ?? t.ui.errorTitle}
        </h3>
        <p className="text-sm text-ink-muted">
          {description ?? t.ui.errorDescription}
        </p>
      </div>
      {onRetry ? (
        <Button variant="secondary" onClick={onRetry}>
          {retryLabel ?? t.ui.retry}
        </Button>
      ) : null}
    </div>
  );
}
