"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { ASSETS, type AssetMeta } from "@/lib/assets";

export interface EmptyStateProps {
  title?: string;
  description?: string;
  illustration?: AssetMeta;
  action?: ReactNode;
}

export function EmptyState({
  title,
  description,
  illustration = ASSETS.illustrations.snowCatEmpty,
  action,
}: EmptyStateProps) {
  const { t } = useLanguage();

  return (
    <div className="flex flex-col items-center justify-center gap-4 px-4 py-10 text-center">
      <Image
        src={illustration.src}
        alt=""
        width={illustration.width}
        height={illustration.height}
        sizes="(max-width: 640px) 176px, 192px"
        className="wl-decor-lift h-auto w-44 max-w-full select-none object-contain sm:w-48"
        aria-hidden="true"
      />
      <div className="max-w-sm space-y-1.5">
        <h3 className="font-heading text-xl font-bold text-ink">
          {title ?? t.ui.emptyTitle}
        </h3>
        <p className="text-sm text-ink-muted">
          {description ?? t.ui.emptyDescription}
        </p>
      </div>
      {action ? <div className="pt-2">{action}</div> : null}
    </div>
  );
}
