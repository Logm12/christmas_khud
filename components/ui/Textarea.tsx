"use client";

import { useId, type ReactNode, type TextareaHTMLAttributes } from "react";
import { useLanguage } from "@/components/providers/LanguageProvider";

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  hint?: string;
  counter?: ReactNode;
}

export function Textarea({
  label,
  required,
  error,
  hint,
  counter,
  id,
  rows = 4,
  className = "",
  ...rest
}: TextareaProps) {
  const { t } = useLanguage();
  const autoId = useId();
  const textareaId = id ?? autoId;
  const errorId = `${textareaId}-error`;
  const hintId = `${textareaId}-hint`;

  const describedBy =
    [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") ||
    undefined;

  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={textareaId}
        className="font-heading text-sm font-bold text-primary-hover"
      >
        {label}
        {required ? (
          <>
            <span className="ml-1 text-error" aria-hidden="true">
              *
            </span>
            <span className="sr-only"> ({t.ui.required})</span>
          </>
        ) : null}
      </label>

      <textarea
        id={textareaId}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={[
          "w-full rounded-[var(--radius-control)] border bg-card-strong/60 px-4 py-3 text-sm text-ink placeholder:text-ink-muted",
          "transition-colors",
          error ? "border-error" : "border-border focus:border-primary",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        {...rest}
      />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {error ? (
            <p
              id={errorId}
              role="alert"
              className="text-xs font-medium text-error"
            >
              {error}
            </p>
          ) : hint ? (
            <p id={hintId} className="text-xs text-ink-muted">
              {hint}
            </p>
          ) : null}
        </div>
        {counter ? <div className="shrink-0">{counter}</div> : null}
      </div>
    </div>
  );
}
