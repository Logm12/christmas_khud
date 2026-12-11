"use client";

import { useLanguage } from "@/components/providers/LanguageProvider";

interface SceneAnchor {
  id: string;
  label: string;
}

export function WarmWinterSceneNav({
  activeIndex,
  onSelectScene,
}: {
  activeIndex: number;
  onSelectScene?: (index: number) => void;
}) {
  const { t } = useLanguage();

  const scenes: SceneAnchor[] = [
    { id: "scene-1", label: t.warmWinter.scene1Label },
    { id: "scene-2", label: t.warmWinter.scene2Label },
    { id: "scene-3", label: t.warmWinter.scene3Label },
    { id: "scene-4", label: t.warmWinter.scene4Label },
    { id: "scene-5", label: t.warmWinter.scene5Label },
    { id: "scene-6", label: t.warmWinter.scene6Label },
  ];

  const progressPercent = Math.round(((activeIndex + 1) / scenes.length) * 100);

  return (
    <nav
      aria-label={t.warmWinter.sceneNavLabel}
      className="rounded-[var(--radius-card)] border border-border bg-card/95 p-3 shadow-[var(--shadow-card)]"
    >
      <div className="mb-2 flex items-center justify-between gap-2 text-xs font-semibold text-ink-muted">
        <span>{t.warmWinter.progressLabel}</span>
        <span>
          {activeIndex + 1} / {scenes.length}
        </span>
      </div>
      <div
        aria-hidden="true"
        className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-surface"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
          style={{ width: `${progressPercent}%` }}
        />
      </div>
      <ol className="flex flex-wrap gap-1.5">
        {scenes.map((scene, idx) => {
          const isCurrent = idx === activeIndex;
          return (
            <li key={scene.id}>
              <a
                href={`#${scene.id}`}
                onClick={() => onSelectScene?.(idx)}
                aria-current={isCurrent ? "step" : undefined}
                className={`inline-flex min-h-9 items-center rounded-[var(--radius-control)] border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  isCurrent
                    ? "border-primary bg-primary text-on-primary"
                    : "border-border bg-page text-ink hover:border-accent hover:text-accent"
                }`}
              >
                {scene.label}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
