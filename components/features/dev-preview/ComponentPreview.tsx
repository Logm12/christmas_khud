"use client";

import { useState } from "react";
import Image from "next/image";
import { GarlandDecor } from "@/components/effects/GarlandDecor";
import { Reveal } from "@/components/effects/Reveal";
import { Container } from "@/components/layout/Container";
import { useLanguage } from "@/components/providers/LanguageProvider";
import {
  Button,
  Card,
  CharacterCounter,
  Checkbox,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  Skeleton,
  Textarea,
  useToast,
} from "@/components/ui";
import { ASSETS } from "@/lib/assets";

const COLOR_SWATCHES = [
  { name: "bg-page", hex: "#FFFAF8", className: "bg-page border border-border" },
  { name: "bg-card", hex: "#F5DDE5", className: "bg-card" },
  { name: "bg-card-strong", hex: "#EBC6D1", className: "bg-card-strong" },
  { name: "bg-header", hex: "#EED8DD", className: "bg-header" },
  { name: "text-ink", hex: "#392437", className: "bg-ink" },
  { name: "bg-primary", hex: "#942347", className: "bg-primary" },
  { name: "bg-festive", hex: "#FFD2B8", className: "bg-festive" },
  { name: "text-error", hex: "#B42318", className: "bg-error" },
  { name: "text-success", hex: "#2F5D3A", className: "bg-success" },
] as const;

const ICON_ITEMS = Object.entries(ASSETS.icons);

export function ComponentPreview() {
  const { t } = useLanguage();
  const { toast } = useToast();

  const [titleValue, setTitleValue] = useState("");
  const [wishValue, setWishValue] = useState("");
  const [consentChecked, setConsentChecked] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <div className="wl-grid-paper py-10 sm:py-14">
      <Container className="space-y-12">
        <header className="space-y-2 border-b border-border pb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            DEV PREVIEW
          </p>
          <h1 className="font-heading text-3xl font-black text-ink sm:text-4xl">
            {t.preview.title}
          </h1>
          <p className="text-sm text-ink-muted">{t.preview.note}</p>
        </header>

        {/* Typography */}
        <section className="space-y-4">
          <h2 className="font-heading text-2xl font-bold text-ink">
            {t.preview.sections.typography}
          </h2>
          <Card className="space-y-3 bg-page border border-border">
            <p className="font-heading text-4xl font-black text-ink">
              Heading / Hero — Thắp sáng mùa đông
            </p>
            <p className="font-heading text-2xl font-bold text-ink">
              Heading / H1 — Tường lời chúc
            </p>
            <p className="font-heading text-lg font-bold text-ink">
              Heading / H2 — Quy tắc &amp; Quyền riêng tư
            </p>
            <p className="text-base text-ink">
              Body / Regular — Một tấm thiệp, một điều ấm áp.
            </p>
            <p className="text-xs text-ink-muted">
              Body / Small — Tiếng Việt có dấu đầy đủ: ă, â, đ, ê, ô, ơ, ư.
            </p>
          </Card>
        </section>

        {/* Color Swatches */}
        <section className="space-y-4">
          <h2 className="font-heading text-2xl font-bold text-ink">
            {t.preview.sections.colors}
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {COLOR_SWATCHES.map((swatch) => (
              <div
                key={swatch.name}
                className="flex items-center gap-3 rounded-[var(--radius-control)] border border-border bg-page p-3"
              >
                <span
                  className={`size-10 shrink-0 rounded-lg ${swatch.className}`}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-ink">
                    {swatch.name}
                  </p>
                  <p className="text-xs text-ink-muted">{swatch.hex}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Buttons */}
        <section className="space-y-4">
          <h2 className="font-heading text-2xl font-bold text-ink">
            {t.preview.sections.buttons}
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary">{t.preview.buttons.primary}</Button>
            <Button variant="secondary">{t.preview.buttons.secondary}</Button>
            <Button variant="ghost">{t.preview.buttons.ghost}</Button>
            <Button
              variant="primary"
              loading
              loadingLabel={t.preview.buttons.loading}
            >
              {t.preview.buttons.primary}
            </Button>
            <Button variant="primary" disabled>
              {t.preview.buttons.disabled}
            </Button>
          </div>
        </section>

        {/* Form Controls */}
        <section className="space-y-4">
          <h2 className="font-heading text-2xl font-bold text-ink">
            {t.preview.sections.form}
          </h2>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-4 rounded-[var(--radius-card)] border border-border bg-page p-6">
              <Input
                label={t.preview.form.titleLabel}
                required
                placeholder={t.preview.form.titlePlaceholder}
                value={titleValue}
                onChange={(e) => setTitleValue(e.target.value)}
              />
              <Textarea
                label={t.preview.form.wishLabel}
                required
                placeholder={t.preview.form.wishPlaceholder}
                value={wishValue}
                onChange={(e) => setWishValue(e.target.value)}
                counter={<CharacterCounter value={wishValue} max={300} />}
              />
              <Checkbox
                label={t.preview.form.consentLabel}
                description={t.preview.form.consentHint}
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
              />
            </div>

            <div className="space-y-4 rounded-[var(--radius-card)] border border-border bg-page p-6">
              <Textarea
                label={t.preview.form.wishErrorLabel}
                required
                placeholder={t.preview.form.wishPlaceholder}
                error={t.preview.form.wishError}
                defaultValue=""
                counter={<CharacterCounter value="" max={300} />}
              />
            </div>
          </div>
        </section>

        {/* Card */}
        <section className="space-y-4">
          <h2 className="font-heading text-2xl font-bold text-ink">
            {t.preview.sections.cards}
          </h2>
          <div className="max-w-md">
            <Card as="article" className="space-y-4">
              <p className="text-xs font-medium text-ink-muted">
                {t.preview.card.toLabel}
              </p>
              <p className="text-base leading-relaxed text-ink">
                {t.preview.card.body}
              </p>
              <div className="flex items-center justify-between gap-4 pt-2 text-xs text-ink-muted">
                <span>_ {t.preview.card.fromLabel}</span>
                <span className="font-medium text-primary">
                  {t.preview.card.reportAction}
                </span>
              </div>
            </Card>
          </div>
        </section>

        {/* Modal & Toast */}
        <section className="space-y-4">
          <h2 className="font-heading text-2xl font-bold text-ink">
            {t.preview.sections.feedback}
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={() => setModalOpen(true)}>
              {t.preview.feedback.openModal}
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() =>
                toast({
                  message: t.preview.feedback.toastSuccessMessage,
                  variant: "success",
                })
              }
            >
              {t.preview.feedback.toastSuccess}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                toast({
                  message: t.preview.feedback.toastErrorMessage,
                  variant: "error",
                })
              }
            >
              {t.preview.feedback.toastError}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                toast({
                  message: t.preview.feedback.toastInfoMessage,
                  variant: "info",
                })
              }
            >
              {t.preview.feedback.toastInfo}
            </Button>
          </div>

          <Modal
            open={modalOpen}
            onClose={() => setModalOpen(false)}
            title={t.preview.feedback.modalTitle}
            footer={
              <>
                <Button variant="ghost" onClick={() => setModalOpen(false)}>
                  {t.ui.close}
                </Button>
                <Button
                  variant="primary"
                  onClick={() => {
                    setModalOpen(false);
                    toast({
                      message: t.preview.feedback.toastSuccessMessage,
                      variant: "success",
                    });
                  }}
                >
                  {t.preview.feedback.modalConfirm}
                </Button>
              </>
            }
          >
            <p>{t.preview.feedback.modalBody}</p>
          </Modal>
        </section>

        {/* States */}
        <section className="space-y-4">
          <h2 className="font-heading text-2xl font-bold text-ink">
            {t.preview.sections.states}
          </h2>
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="space-y-3 bg-page border border-border">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-4 w-1/2" />
            </Card>
            <Card className="bg-page border border-border">
              <EmptyState />
            </Card>
            <Card className="bg-page border border-border">
              <ErrorState
                onRetry={() =>
                  toast({
                    message: t.preview.feedback.toastInfoMessage,
                    variant: "info",
                  })
                }
              />
            </Card>
          </div>
        </section>

        {/* Motion & Decor */}
        <section className="space-y-4">
          <h2 className="font-heading text-2xl font-bold text-ink">
            {t.preview.sections.motion}
          </h2>
          <Reveal>
            <Card className="flex flex-col items-center gap-4 bg-page border border-border sm:flex-row sm:justify-between">
              <div className="space-y-1">
                <h3 className="font-heading text-xl font-bold text-ink">
                  {t.preview.motion.revealHeading}
                </h3>
                <p className="text-sm text-ink-muted">
                  {t.preview.motion.revealBody}
                </p>
              </div>
              <GarlandDecor className="w-48 shrink-0" />
            </Card>
          </Reveal>
        </section>

        {/* Icons Gallery */}
        <section className="space-y-4">
          <h2 className="font-heading text-2xl font-bold text-ink">
            {t.preview.sections.assets}
          </h2>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-7">
            {ICON_ITEMS.map(([key, meta]) => (
              <div
                key={key}
                className="flex flex-col items-center gap-2 rounded-[var(--radius-control)] border border-border bg-page p-3 text-center"
              >
                <Image
                  src={meta.src}
                  alt={key}
                  width={36}
                  height={36}
                  unoptimized
                  className="size-9 object-contain"
                />
                <span className="text-xs font-medium text-ink-muted">
                  {key}
                </span>
              </div>
            ))}
          </div>
        </section>
      </Container>
    </div>
  );
}
