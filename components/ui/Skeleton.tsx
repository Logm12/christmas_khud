import type { HTMLAttributes } from "react";

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  className?: string;
}

export function Skeleton({ className = "h-4 w-full", ...rest }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`rounded bg-card-strong/70 motion-safe:animate-pulse ${className}`}
      {...rest}
    />
  );
}
