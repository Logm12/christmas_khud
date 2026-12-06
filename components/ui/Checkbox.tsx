"use client";

import { useId, type InputHTMLAttributes } from "react";

export interface CheckboxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  description?: string;
  error?: string;
}

export function Checkbox({
  label,
  description,
  error,
  id,
  className = "",
  ...rest
}: CheckboxProps) {
  const autoId = useId();
  const checkboxId = id ?? autoId;
  const errorId = `${checkboxId}-error`;
  const descId = `${checkboxId}-desc`;

  const describedBy =
    [error ? errorId : null, description ? descId : null]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={checkboxId}
        className={`flex min-h-11 cursor-pointer items-start gap-3 py-2 text-sm text-ink ${className}`}
      >
        <input
          id={checkboxId}
          type="checkbox"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className="mt-0.5 size-5 shrink-0 cursor-pointer rounded border border-border accent-primary"
          {...rest}
        />
        <span className="flex flex-col gap-0.5 leading-snug">
          <span className="font-medium">{label}</span>
          {description ? (
            <span id={descId} className="text-xs text-ink-muted">
              {description}
            </span>
          ) : null}
        </span>
      </label>
      {error ? (
        <p id={errorId} role="alert" className="text-xs font-medium text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
