"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Lock, Pause, Play, RotateCcw } from "lucide-react";
import { GIFT_HUNT_MILESTONES } from "@/lib/christmas/game-domain";
import { GarlandDecor } from "@/components/effects/GarlandDecor";
import { OrnamentIconSvg } from "@/components/features/tree/OrnamentSvg";
import { Container } from "@/components/layout/Container";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { Button, ButtonLink, Card } from "@/components/ui";
import { GiftSvg } from "./GiftSvg";
import { useGiftHunt } from "./useGiftHunt";

export function GiftHuntView() {
  const { t } = useLanguage();
  const game = useGiftHunt();

  // Keyboard Space/Enter shortcut to catch lowest active gift while playing
  useEffect(() => {
    if (game.round.phase !== "playing") return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && target.tagName === "BUTTON") {
        return;
      }
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        game.catchLowestGift();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [game]);

  const unlockedSet = new Set(game.progress.unlockedOrnamentIds);
  const secondsLeft =
    game.round.remainingMs !== null
      ? Math.ceil(game.round.remainingMs / 1000)
      : null;

  return (
    <div className="wl-grid-paper flex flex-1 flex-col pb-12 sm:pb-16">
      <GarlandDecor />

      <Container className="max-w-4xl space-y-6 pt-3 sm:space-y-8 sm:pt-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent underline-offset-4 hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>{t.giftHunt.backHome}</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-[var(--radius-control)] border border-border bg-card px-3 py-1.5 text-ink">
              {t.giftHunt.bestScoreLabel}: {game.progress.bestScore}
            </span>
          </div>
        </div>

        <header className="space-y-2">
          <h1 className="font-heading text-3xl font-black text-ink sm:text-5xl">
            {t.giftHunt.pageTitle}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-muted sm:text-base">
            {t.giftHunt.subtitle}
          </p>
        </header>

        {/* Idle / Start screen */}
        {game.round.phase === "idle" ? (
          <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
            <Card className="space-y-5 border border-border">
              <div className="space-y-2">
                <h2 className="font-heading text-xl font-bold text-ink">
                  {t.giftHunt.instructionsTitle}
                </h2>
                <p className="text-sm leading-relaxed text-ink-muted">
                  {t.giftHunt.instructionsBody}
                </p>
              </div>

              {game.reducedMotionDetected ? (
                <p className="rounded-[var(--radius-control)] border border-border bg-surface-soft px-4 py-2.5 text-xs font-medium text-ink">
                  {t.giftHunt.reducedMotionNote}
                </p>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => game.chooseMode("standard")}
                  aria-pressed={game.selectedMode === "standard"}
                  className={`flex cursor-pointer flex-col items-start gap-1 rounded-[var(--radius-control)] border p-4 text-left transition-colors ${
                    game.selectedMode === "standard"
                      ? "border-primary bg-surface text-ink ring-1 ring-primary/30"
                      : "border-border bg-page text-ink hover:bg-surface-soft"
                  }`}
                >
                  <span className="font-heading text-sm font-bold">
                    {t.giftHunt.modeStandardTitle}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {t.giftHunt.modeStandardBody}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => game.chooseMode("accessible")}
                  aria-pressed={game.selectedMode === "accessible"}
                  className={`flex cursor-pointer flex-col items-start gap-1 rounded-[var(--radius-control)] border p-4 text-left transition-colors ${
                    game.selectedMode === "accessible"
                      ? "border-primary bg-surface text-ink ring-1 ring-primary/30"
                      : "border-border bg-page text-ink hover:bg-surface-soft"
                  }`}
                >
                  <span className="font-heading text-sm font-bold">
                    {t.giftHunt.modeAccessibleTitle}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {t.giftHunt.modeAccessibleBody}
                  </span>
                </button>
              </div>

              <div className="pt-1">
                <Button
                  variant="primary"
                  onClick={() => game.startRound(game.selectedMode)}
                >
                  <Play className="size-4" aria-hidden="true" />
                  <span>{t.giftHunt.startButton}</span>
                </Button>
              </div>
            </Card>

            <Card className="space-y-4 border border-border">
              <h2 className="font-heading text-lg font-bold text-ink">
                {t.giftHunt.milestonesTitle}
              </h2>
              <ul className="space-y-2.5">
                {GIFT_HUNT_MILESTONES.map((milestone) => {
                  const unlocked = unlockedSet.has(milestone.ornamentId);
                  return (
                    <li
                      key={milestone.ornamentId}
                      className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-border bg-surface-soft/55 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <OrnamentIconSvg id={milestone.ornamentId} size={26} />
                        <div>
                          <p className="font-semibold text-ink">
                            {t.tree.ornaments[milestone.ornamentId]}
                          </p>
                          <p className="text-ink-muted">
                            {t.giftHunt.milestoneScoreLabel.replace(
                              "{score}",
                              String(milestone.minScore),
                            )}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          unlocked ? "text-pine" : "text-ink-muted"
                        }`}
                      >
                        {unlocked ? (
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        ) : (
                          <Lock className="size-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {unlocked
                            ? t.giftHunt.unlockedBadge
                            : t.giftHunt.lockedBadge}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </div>
        ) : null}

        {/* Playing or Paused Arena */}
        {game.round.phase === "playing" || game.round.phase === "paused" ? (
          <Card className="space-y-4 border border-border">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-sm font-bold text-ink">
                <span className="rounded-[var(--radius-control)] bg-surface px-3 py-1.5">
                  {t.giftHunt.scoreLabel}: {game.round.score}
                </span>
                <span className="rounded-[var(--radius-control)] bg-surface-soft px-3 py-1.5">
                  {secondsLeft !== null
                    ? `${t.giftHunt.timeLeftLabel}: ${secondsLeft}s`
                    : t.giftHunt.untimedLabel}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {game.round.phase === "playing" ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={game.pauseRound}
                  >
                    <Pause className="size-4" aria-hidden="true" />
                    <span>{t.giftHunt.pauseButton}</span>
                  </Button>
                ) : (
                  <Button size="sm" variant="primary" onClick={game.resumeRound}>
                    <Play className="size-4" aria-hidden="true" />
                    <span>{t.giftHunt.resumeButton}</span>
                  </Button>
                )}

                {game.round.mode === "accessible" ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={game.endAccessibleRound}
                  >
                    {t.giftHunt.resultHeading}
                  </Button>
                ) : null}
              </div>
            </div>

            <div
              role="region"
              aria-label={t.giftHunt.arenaLabel}
              className="relative h-[360px] w-full overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface-soft/80 select-none sm:h-[420px]"
            >
              {game.round.gifts.map((gift) => (
                <button
                  key={gift.id}
                  type="button"
                  disabled={game.round.phase !== "playing"}
                  aria-label={t.giftHunt.catchGiftLabel}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    game.catchGift(gift.id);
                  }}
                  onClick={() => game.catchGift(gift.id)}
                  style={{
                    left: `${gift.xPercent}%`,
                    top: `${gift.yPercent}%`,
                    transform: "translate(-50%, -50%)",
                    touchAction: "manipulation",
                  }}
                  className="absolute inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-full p-1 transition-transform hover:scale-105 active:scale-95"
                >
                  <GiftSvg variant={gift.variant} size={44} />
                </button>
              ))}

              {game.round.phase === "paused" ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-page/90 p-6 text-center backdrop-blur-xs">
                  <h2 className="font-heading text-2xl font-bold text-ink">
                    {t.giftHunt.pausedHeading}
                  </h2>
                  <p className="max-w-sm text-sm text-ink-muted">
                    {t.giftHunt.pausedBody}
                  </p>
                  <Button variant="primary" onClick={game.resumeRound}>
                    <Play className="size-4" aria-hidden="true" />
                    <span>{t.giftHunt.resumeButton}</span>
                  </Button>
                </div>
              ) : null}
            </div>

            <p className="text-center text-xs text-ink-muted">
              {t.giftHunt.keyboardCatchHint}
            </p>
          </Card>
        ) : null}

        {/* Finished / Results screen */}
        {game.round.phase === "finished" ? (
          <Card className="space-y-6 border border-border">
            <div className="space-y-2 text-center">
              <h2 className="font-heading text-2xl font-black text-ink sm:text-3xl">
                {t.giftHunt.resultHeading}
              </h2>
              <p className="text-base font-semibold text-primary">
                {t.giftHunt.resultScoreLine.replace(
                  "{score}",
                  String(game.round.score),
                )}
              </p>
            </div>

            <div className="space-y-3 rounded-[var(--radius-control)] border border-border bg-surface-soft/60 p-4">
              <h3 className="font-heading text-sm font-bold text-ink">
                {t.giftHunt.newlyUnlockedTitle}
              </h3>
              {game.newlyUnlocked.length > 0 ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {game.newlyUnlocked.map((id) => (
                    <div
                      key={id}
                      className="flex items-center gap-2.5 rounded-[var(--radius-control)] border border-border bg-card px-3 py-2 text-sm font-semibold text-ink"
                    >
                      <OrnamentIconSvg id={id} size={26} />
                      <span>{t.tree.ornaments[id]}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-ink-muted">
                  {t.giftHunt.noNewUnlockNote}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button
                variant="secondary"
                onClick={() => game.startRound(game.selectedMode)}
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                <span>{t.giftHunt.playAgain}</span>
              </Button>
              <ButtonLink href="/christmas-tree" variant="primary">
                {t.giftHunt.decorateTreeCta}
              </ButtonLink>
              <ButtonLink href="/send" variant="ghost">
                {t.giftHunt.sendWishCta}
              </ButtonLink>
            </div>
          </Card>
        ) : null}
      </Container>
    </div>
  );
}
