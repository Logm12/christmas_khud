"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { GarlandDecor } from "@/components/effects/GarlandDecor";
import { Container } from "@/components/layout/Container";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { Button, ButtonLink, Card, Modal } from "@/components/ui";
import { OrnamentPalette } from "./OrnamentPalette";
import { TreeSvgCanvas } from "./TreeSvgCanvas";
import { TreeToolbar } from "./TreeToolbar";
import { useChristmasTree } from "./useChristmasTree";

export function ChristmasTreeView() {
  const { t } = useLanguage();
  const tree = useChristmasTree();
  const [m03Ref, setM03Ref] = useState<string | null>(null);
  const [recordingM03, setRecordingM03] = useState(false);
  const [m03Error, setM03Error] = useState<string | null>(null);

  const handleRecordM03 = async () => {
    if (tree.tree.ornaments.length === 0 || recordingM03) return;
    setRecordingM03(true);
    setM03Error(null);
    const ref = `M03-${Date.now().toString(36).toUpperCase()}`;
    try {
      if (process.env.NEXT_PUBLIC_USE_MOCK_API !== "true") {
        const res = await fetch("/api/challenge/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mission: "M03",
            action_ref: ref,
            proof_strength: "manual_screenshot",
          }),
        });
        if (!res.ok) {
          const errBody = (await res.json().catch(() => null)) as {
            error?: { message?: string };
          } | null;
          throw new Error(errBody?.error?.message ?? t.ui.errorDescription);
        }
        const data = (await res.json().catch(() => null)) as {
          completion?: { mission?: string; action_ref?: string };
        } | null;
        if (
          data?.completion?.mission !== "M03" ||
          typeof data.completion.action_ref !== "string" ||
          data.completion.action_ref.trim().length === 0
        ) {
          throw new Error(t.ui.errorDescription);
        }
        setM03Ref(data.completion.action_ref);
      } else {
        window.sessionStorage.setItem(
          "wl_m03_receipt_preview",
          JSON.stringify({
            mission: "M03",
            action_ref: ref,
            proof_strength: "manual_screenshot",
            short_answer: null,
            completed_at: new Date().toISOString(),
          }),
        );
        setM03Ref(ref);
      }
    } catch (err) {
      setM03Error(err instanceof Error ? err.message : t.ui.errorDescription);
    } finally {
      setRecordingM03(false);
    }
  };

  return (
    <div className="wl-grid-paper flex flex-1 flex-col pb-12 sm:pb-16">
      <GarlandDecor />

      <Container className="space-y-6 pt-3 sm:space-y-8 sm:pt-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent underline-offset-4 hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>{t.tree.backHome}</span>
          </Link>

          <p className="rounded-[var(--radius-control)] border border-border bg-card px-3 py-1.5 text-xs font-semibold text-ink">
            {t.tree.countLabel}: {tree.tree.ornaments.length} / {tree.maxOrnaments}
          </p>
        </div>

        <header className="space-y-2">
          <h1 className="font-heading text-3xl font-black text-ink sm:text-5xl">
            {t.tree.pageTitle}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-muted sm:text-base">
            {t.tree.subtitle}
          </p>
        </header>

        <div className="grid items-start gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <Card className="space-y-4 border border-border">
            <TreeSvgCanvas
              svgRef={tree.svgRef}
              topper={tree.tree.topper}
              lightsOn={tree.tree.lightsOn}
              ornaments={tree.tree.ornaments}
              selectedOrnamentId={tree.selectedOrnamentId}
              activeCatalogId={tree.selectedCatalogId}
              onSelectOrnament={tree.setSelectedOrnamentId}
              onPlaceAt={tree.placeAt}
              onBeginDragMove={tree.beginDragMove}
              onMoveOrnament={tree.handleMoveOrnament}
              onNudgeOrnament={tree.handleNudgeOrnament}
              onRemoveOrnament={tree.handleRemoveOrnament}
            />
            <p className="text-center text-xs text-ink-muted">
              {t.tree.keyboardHint}
            </p>

            <div className="space-y-3 border-t border-border/70 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={recordingM03}
                  disabled={tree.tree.ornaments.length === 0 || recordingM03}
                  onClick={() => void handleRecordM03()}
                >
                  {t.tree.m03RecordButton}
                </Button>
                {tree.tree.ornaments.length === 0 ? (
                  <p className="text-xs text-ink-muted">
                    {t.tree.m03NeedOrnamentHint}
                  </p>
                ) : null}
                {m03Error ? (
                  <p role="alert" className="text-xs font-semibold text-error">
                    {m03Error}
                  </p>
                ) : null}
              </div>

              {m03Ref ? (
                <div
                  role="status"
                  data-testid="m03-receipt-card"
                  className="wl-light-up space-y-2 rounded-[var(--radius-control)] border-2 border-success/50 bg-page p-3"
                >
                  <div className="flex items-center gap-2 text-success">
                    <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                    <p className="text-sm font-bold">{t.tree.m03ReceiptTitle}</p>
                  </div>
                  <p className="text-xs text-ink">
                    {t.tree.m03ReceiptCodeLabel}:{" "}
                    <code className="font-mono font-bold">{m03Ref}</code>
                  </p>
                  <p className="text-xs text-ink-muted">
                    {t.tree.m03ReceiptInstruction}
                  </p>
                  <ButtonLink href="/challenge" variant="secondary" size="sm">
                    {t.tree.m03ToChallengeCta}
                  </ButtonLink>
                </div>
              ) : null}
            </div>
          </Card>

          <div className="space-y-6">
            <Card className="border border-border">
              <TreeToolbar
                topper={tree.tree.topper}
                lightsOn={tree.tree.lightsOn}
                canUndo={tree.canUndo}
                hasOrnaments={tree.tree.ornaments.length > 0}
                hasSelectedOrnament={tree.selectedOrnamentId !== null}
                exporting={tree.exporting}
                onSelectTopper={tree.handleSelectTopper}
                onToggleLights={tree.handleToggleLights}
                onUndo={tree.handleUndo}
                onRequestReset={() => tree.setResetModalOpen(true)}
                onRemoveSelected={tree.handleRemoveSelected}
                onExportPng={() => void tree.handleExportPng()}
              />
            </Card>

            <Card className="border border-border">
              <OrnamentPalette
                activeCategory={tree.activeCategory}
                onChangeCategory={tree.setActiveCategory}
                selectedCatalogId={tree.selectedCatalogId}
                onSelectCatalogId={tree.setSelectedCatalogId}
                unlockedIds={tree.unlockedIds}
                limitReached={tree.limitReached}
                onPlaceSelected={tree.placeSelectedAtNextSpot}
              />
            </Card>
          </div>
        </div>

        {/* Cross-feature CTAs */}
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="flex flex-col justify-between gap-4 border border-border bg-surface-soft/70 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <h2 className="font-heading text-lg font-bold text-ink">
                {t.tree.ctaSendTitle}
              </h2>
              <p className="text-sm text-ink-muted">{t.tree.ctaSendBody}</p>
            </div>
            <ButtonLink href="/send" variant="primary" className="shrink-0">
              {t.tree.ctaSendButton}
            </ButtonLink>
          </Card>

          <Card className="flex flex-col justify-between gap-4 border border-border sm:flex-row sm:items-center">
            <div className="space-y-1">
              <h2 className="font-heading text-lg font-bold text-ink">
                {t.tree.ctaHuntTitle}
              </h2>
              <p className="text-sm text-ink-muted">{t.tree.ctaHuntBody}</p>
            </div>
            <ButtonLink
              href="/gift-hunt"
              variant="secondary"
              className="shrink-0"
            >
              {t.tree.ctaHuntButton}
            </ButtonLink>
          </Card>
        </div>
      </Container>

      <Modal
        open={tree.resetModalOpen}
        onClose={() => tree.setResetModalOpen(false)}
        title={t.tree.resetModalTitle}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => tree.setResetModalOpen(false)}
            >
              {t.tree.resetCancel}
            </Button>
            <Button variant="primary" onClick={tree.confirmReset}>
              {t.tree.resetConfirm}
            </Button>
          </>
        }
      >
        <p>{t.tree.resetModalBody}</p>
      </Modal>
    </div>
  );
}
