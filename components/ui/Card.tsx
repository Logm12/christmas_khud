import type { HTMLAttributes, ReactNode } from "react";

export interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: "div" | "article" | "section";
  children: ReactNode;
}

export function Card({
  as: Tag = "div",
  className = "",
  children,
  ...rest
}: CardProps) {
  return (
    <Tag
      className={`rounded-[var(--radius-card)] bg-card p-4 shadow-[var(--shadow-card)] sm:p-6 ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}
