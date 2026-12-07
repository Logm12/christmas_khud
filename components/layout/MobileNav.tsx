"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "./Container";
import { PRIMARY_CTA_HREF, PUBLIC_NAV_ITEMS } from "./nav-items";

export interface MobileNavProps {
  id: string;
  open: boolean;
  onClose: () => void;
}

export function MobileNav({ id, open, onClose }: MobileNavProps) {
  const { t } = useLanguage();
  const pathname = usePathname();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      id={id}
      className="border-t border-border bg-page/95 py-4 shadow-sm xl:hidden"
    >
      <Container>
        <nav aria-label={t.nav.primaryLabel} className="flex flex-col gap-2">
          {PUBLIC_NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center rounded-[var(--radius-control)] border px-4 py-2 font-heading text-sm font-bold transition-colors ${
                  active
                    ? "border-accent bg-card text-accent"
                    : "border-border bg-page text-accent hover:bg-card/60"
                }`}
              >
                {t.nav[item.key]}
              </Link>
            );
          })}
          <Link
            href="/rules"
            onClick={onClose}
            aria-current={pathname === "/rules" ? "page" : undefined}
            className={`flex min-h-11 items-center rounded-[var(--radius-control)] border px-4 py-2 font-heading text-sm font-bold transition-colors ${
              pathname === "/rules"
                ? "border-accent bg-card text-accent"
                : "border-border bg-page text-accent hover:bg-card/60"
            }`}
          >
            {t.nav.rulesFull}
          </Link>
          <div className="pt-2">
            <ButtonLink
              href={PRIMARY_CTA_HREF}
              variant="primary"
              fullWidth
              onClick={onClose}
            >
              {t.nav.sendCta}
            </ButtonLink>
          </div>
        </nav>
      </Container>
    </div>
  );
}
