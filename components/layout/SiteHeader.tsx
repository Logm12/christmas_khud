"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { ButtonLink } from "@/components/ui/Button";
import { LanguageToggle } from "@/components/ui/LanguageToggle";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { Container } from "./Container";
import { MobileNav } from "./MobileNav";
import { PRIMARY_CTA_HREF, PUBLIC_NAV_ITEMS } from "./nav-items";

export function SiteHeader() {
  const { t } = useLanguage();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const mobileNavId = useId();

  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-header">
      <Container>
        {/* Mobile & Tablet (< xl) */}
        <div className="flex min-h-[72px] items-center justify-between gap-3 py-2 xl:hidden">
          <Link
            href="/"
            aria-label={t.nav.homeLink}
            onClick={() => setMenuOpen(false)}
            className="flex flex-col font-heading text-lg font-black uppercase leading-none tracking-tight text-ink"
          >
            <span>VNU-IS</span>
            <span>WINTER LIGHTS</span>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <LanguageToggle />
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-controls={mobileNavId}
              aria-label={menuOpen ? t.nav.menuClose : t.nav.menuOpen}
              className="inline-flex size-11 cursor-pointer items-center justify-center rounded-[var(--radius-control)] border border-border bg-page text-accent transition-colors hover:bg-card/60"
            >
              {menuOpen ? (
                <X className="size-5" aria-hidden="true" />
              ) : (
                <Menu className="size-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Desktop (xl+) — matches Hi-Fi 3-column header band */}
        <div className="hidden min-h-[88px] grid-cols-[1fr_auto_1fr] items-center gap-4 py-3 xl:grid">
          <nav
            aria-label={t.nav.primaryLabel}
            className="flex items-center gap-2"
          >
            {PUBLIC_NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center rounded-[var(--radius-control)] border px-3 py-2 font-heading text-xs font-bold whitespace-nowrap transition-colors 2xl:px-4 2xl:text-sm ${
                    active
                      ? "border-accent bg-card text-accent"
                      : "border-border bg-page text-accent hover:bg-card/60"
                  }`}
                >
                  {t.nav[item.key]}
                </Link>
              );
            })}
          </nav>

          <Link
            href="/"
            aria-label={t.nav.homeLink}
            className="flex flex-col items-center text-center font-heading text-[2rem] font-black uppercase leading-[0.95] tracking-tight text-ink"
          >
            <span>VNU-IS</span>
            <span>WINTER LIGHTS</span>
          </Link>

          <div className="flex items-center justify-end gap-3">
            <ThemeToggle />
            <LanguageToggle />
            <ButtonLink href={PRIMARY_CTA_HREF} variant="primary">
              {t.nav.sendCta}
            </ButtonLink>
          </div>
        </div>
      </Container>

      <MobileNav
        id={mobileNavId}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
      />
    </header>
  );
}
