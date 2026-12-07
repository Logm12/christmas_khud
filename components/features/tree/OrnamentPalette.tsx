"use client";

import { Lock, Plus } from "lucide-react";
import {
  ORNAMENT_CATALOG,
  isOrnamentUnlocked,
  type OrnamentCatalogId,
  type OrnamentCategory,
  type UnlockableOrnamentId,
} from "@/lib/christmas/catalog";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { Button, ButtonLink } from "@/components/ui";
import { OrnamentIconSvg } from "./OrnamentSvg";

export interface OrnamentPaletteProps {
  activeCategory: OrnamentCategory | "all";
  onChangeCategory: (category: OrnamentCategory | "all") => void;
  selectedCatalogId: OrnamentCatalogId;
  onSelectCatalogId: (id: OrnamentCatalogId) => void;
  unlockedIds: readonly UnlockableOrnamentId[];
  limitReached: boolean;
  onPlaceSelected: () => void;
}

const CATEGORIES: readonly (OrnamentCategory | "all")[] = [
  "all",
  "star",
  "bauble",
  "bell",
  "ribbon",
  "light",
  "snow",
];

export function OrnamentPalette({
  activeCategory,
  onChangeCategory,
  selectedCatalogId,
  onSelectCatalogId,
  unlockedIds,
  limitReached,
  onPlaceSelected,
}: OrnamentPaletteProps) {
  const { t } = useLanguage();

  const baseItems = ORNAMENT_CATALOG.filter(
    (item) =>
      item.unlockMilestoneScore === null &&
      (activeCategory === "all" || item.category === activeCategory),
  );

  const rewardItems = ORNAMENT_CATALOG.filter(
    (item) =>
      item.unlockMilestoneScore !== null &&
      (activeCategory === "all" || item.category === activeCategory),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-lg font-bold text-ink">
          {t.tree.paletteTitle}
        </h2>
        <Button
          size="sm"
          variant="primary"
          disabled={limitReached}
          onClick={onPlaceSelected}
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>{t.tree.placeOnTree}</span>
        </Button>
      </div>

      {/* Category chips */}
      <div
        role="tablist"
        aria-label={t.tree.paletteTitle}
        className="flex flex-wrap gap-1.5"
      >
        {CATEGORIES.map((category) => {
          const active = activeCategory === category;
          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChangeCategory(category)}
              className={`min-h-9 cursor-pointer rounded-[var(--radius-control)] border px-3 py-1 text-xs font-semibold transition-colors ${
                active
                  ? "border-accent bg-surface text-ink"
                  : "border-border bg-page text-ink-muted hover:bg-surface-soft hover:text-ink"
              }`}
            >
              {t.tree.categories[category]}
            </button>
          );
        })}
      </div>

      {/* Base ornaments */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
        {baseItems.map((item) => {
          const selected = selectedCatalogId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              draggable
              onDragStart={(e) => {
                onSelectCatalogId(item.id);
                e.dataTransfer.setData("application/x-ornament-id", item.id);
                e.dataTransfer.effectAllowed = "copy";
              }}
              onClick={() => onSelectCatalogId(item.id)}
              aria-pressed={selected}
              className={`flex min-h-12 cursor-pointer items-center gap-2.5 rounded-[var(--radius-control)] border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                selected
                  ? "border-primary bg-surface text-ink ring-1 ring-primary/30"
                  : "border-border bg-page text-ink hover:bg-surface-soft"
              }`}
            >
              <OrnamentIconSvg id={item.id} size={26} />
              <span className="min-w-0 flex-1 leading-tight">
                {t.tree.ornaments[item.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Unlockable Gift Hunt rewards */}
      {rewardItems.length > 0 ? (
        <div className="space-y-2 border-t border-border pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-heading text-sm font-bold text-ink">
              {t.tree.unlockSectionTitle}
            </h3>
            <ButtonLink href="/gift-hunt" size="sm" variant="ghost">
              {t.tree.playToUnlockCta}
            </ButtonLink>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {rewardItems.map((item) => {
              const unlocked = isOrnamentUnlocked(item.id, unlockedIds);
              const selected = unlocked && selectedCatalogId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!unlocked}
                  draggable={unlocked}
                  onDragStart={(e) => {
                    if (!unlocked) return;
                    onSelectCatalogId(item.id);
                    e.dataTransfer.setData("application/x-ornament-id", item.id);
                    e.dataTransfer.effectAllowed = "copy";
                  }}
                  onClick={() => {
                    if (unlocked) onSelectCatalogId(item.id);
                  }}
                  aria-pressed={unlocked ? selected : undefined}
                  className={`flex min-h-12 items-center gap-2.5 rounded-[var(--radius-control)] border px-3 py-2 text-left text-xs transition-colors ${
                    !unlocked
                      ? "cursor-not-allowed border-border/70 bg-surface-soft/50 text-ink-muted opacity-80"
                      : selected
                        ? "cursor-pointer border-primary bg-surface font-semibold text-ink ring-1 ring-primary/30"
                        : "cursor-pointer border-border bg-page font-semibold text-ink hover:bg-surface-soft"
                  }`}
                >
                  <OrnamentIconSvg id={item.id} size={26} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-tight text-ink">
                      {t.tree.ornaments[item.id]}
                    </span>
                    {!unlocked && item.unlockMilestoneScore !== null ? (
                      <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-ink-muted">
                        <Lock className="size-3 shrink-0" aria-hidden="true" />
                        <span>
                          {t.tree.lockedHint.replace(
                            "{score}",
                            String(item.unlockMilestoneScore),
                          )}
                        </span>
                      </span>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
