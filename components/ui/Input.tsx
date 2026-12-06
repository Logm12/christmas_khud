"use client";

import { useId, type InputHTMLAttributes } from "react";
import { useLanguage } from "@/components/providers/LanguageProvider";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export function Input({
  label,
  required,
  error,
  hint,
  id,
  className = "",
  ...rest
}: InputProps) {
  const { t } = useLanguage();
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  const describedBy =
    [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") ||
    undefined;

  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={inputId}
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

      <input
        id={inputId}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={[
          "min-h-11 w-full rounded-[var(--radius-control)] border bg-card-strong/60 px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted",
          "transition-colors",
          error ? "border-error" : "border-border focus:border-primary",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        {...rest}
      />

      {hint && !error ? (
        <p id={hintId} className="text-xs text-ink-muted">
          {hint}
        </p>
      ) : null}

      {error ? (
        <p id={errorId} role="alert" className="text-xs font-medium text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
