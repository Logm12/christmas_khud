"use client";

import { useLanguage } from "@/components/providers/LanguageProvider";
import { getCounterState } from "./character-counter-utils";

export interface CharacterCounterProps {
  value: string;
  max: number;
  id?: string;
}

export function CharacterCounter({ value, max, id }: CharacterCounterProps) {
  const { t } = useLanguage();
  const { count, over } = getCounterState(value, max);

  return (
    <span
      id={id}
      aria-live="polite"
      className={`text-xs font-medium tabular-nums ${
        over ? "text-error" : "text-ink-muted"
      }`}
    >
      {count}/{max} <span className="sr-only">{t.ui.characters}</span>
    </span>
  );
}
