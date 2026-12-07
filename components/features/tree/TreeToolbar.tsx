"use client";

import { Download, Lightbulb, RotateCcw, Trash2, Undo2 } from "lucide-react";
import { TREE_TOPPERS, type TreeTopperId } from "@/lib/christmas/catalog";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { Button } from "@/components/ui";

export interface TreeToolbarProps {
  topper: TreeTopperId;
  lightsOn: boolean;
  canUndo: boolean;
  hasOrnaments: boolean;
  hasSelectedOrnament: boolean;
  exporting: boolean;
  onSelectTopper: (topper: TreeTopperId) => void;
  onToggleLights: () => void;
  onUndo: () => void;
  onRequestReset: () => void;
  onRemoveSelected: () => void;
  onExportPng: () => void;
}

export function TreeToolbar({
  topper,
  lightsOn,
  canUndo,
  hasOrnaments,
  hasSelectedOrnament,
  exporting,
  onSelectTopper,
  onToggleLights,
  onUndo,
  onRequestReset,
  onRemoveSelected,
  onExportPng,
}: TreeToolbarProps) {
  const { t } = useLanguage();

  return (
    <div className="space-y-3">
      {/* Topper selector */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
          {t.tree.topperLabel}:
        </span>
        <div className="flex flex-wrap gap-1.5">
          {TREE_TOPPERS.map((candidate) => {
            const active = topper === candidate;
            return (
              <button
                key={candidate}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectTopper(candidate)}
                className={`min-h-10 cursor-pointer rounded-[var(--radius-control)] border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "border-accent bg-surface text-ink"
                    : "border-border bg-page text-ink-muted hover:bg-surface-soft hover:text-ink"
                }`}
              >
                {t.tree.toppers[candidate]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Primary action controls */}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={lightsOn ? "primary" : "secondary"}
          aria-pressed={lightsOn}
          onClick={onToggleLights}
        >
          <Lightbulb className="size-4" aria-hidden="true" />
          <span>{lightsOn ? t.tree.lightsOn : t.tree.lightsOff}</span>
        </Button>

        <Button
          size="sm"
          variant="secondary"
          disabled={!canUndo}
          onClick={onUndo}
        >
          <Undo2 className="size-4" aria-hidden="true" />
          <span>{t.tree.undo}</span>
        </Button>

        {hasSelectedOrnament ? (
          <Button size="sm" variant="secondary" onClick={onRemoveSelected}>
            <Trash2 className="size-4" aria-hidden="true" />
            <span>{t.tree.removeSelected}</span>
          </Button>
        ) : null}

        <Button
          size="sm"
          variant="ghost"
          disabled={!hasOrnaments && topper === "star" && lightsOn}
          onClick={onRequestReset}
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          <span>{t.tree.reset}</span>
        </Button>

        <Button
          size="sm"
          variant="secondary"
          loading={exporting}
          onClick={onExportPng}
        >
          <Download className="size-4" aria-hidden="true" />
          <span>{t.tree.exportPng}</span>
        </Button>
      </div>
    </div>
  );
}
