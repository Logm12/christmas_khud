"use client";

import { useLanguage } from "@/components/providers/LanguageProvider";
import { Container } from "@/components/layout/Container";
import { Button, LanguageToggle, ThemeToggle } from "@/components/ui";

export interface AdminHeaderProps {
  authenticated?: boolean;
  onLogout?: () => void;
  loggingOut?: boolean;
}

export function AdminHeader({
  authenticated = false,
  onLogout,
  loggingOut = false,
}: AdminHeaderProps) {
  const { t } = useLanguage();

  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-header">
      <Container>
        <div className="grid min-h-[84px] grid-cols-[1fr_auto] items-center gap-3 py-3 sm:grid-cols-[1fr_auto_1fr]">
          <div className="hidden sm:block" aria-hidden="true" />

          <div className="flex flex-col font-heading text-xl font-black uppercase leading-[0.95] tracking-tight text-ink sm:items-center sm:text-center sm:text-2xl">
            <span>VNU-IS</span>
            <span>WINTER LIGHTS</span>
          </div>

          <div className="flex items-center justify-end gap-2">
            <ThemeToggle />
            <LanguageToggle />
            {authenticated && onLogout ? (
              <Button
                variant="secondary"
                size="sm"
                loading={loggingOut}
                onClick={onLogout}
              >
                {t.admin.logoutButton}
              </Button>
            ) : null}
          </div>
        </div>
      </Container>
    </header>
  );
}
