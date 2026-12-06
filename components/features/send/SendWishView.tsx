"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { useLanguage } from "@/components/providers/LanguageProvider";
import {
  Button,
  Card,
  CharacterCounter,
  Checkbox,
  Input,
  Modal,
  Textarea,
} from "@/components/ui";
import { ASSETS } from "@/lib/assets";
import { WISH_LIMITS } from "@/shared/contracts";
import { useSendWishForm } from "./useSendWishForm";

export function SendWishView() {
  const { t } = useLanguage();
  const {
    values,
    fieldErrors,
    formError,
    submitting,
    hasAnyContent,
    updateField,
    clearDraft,
    submit,
  } = useSendWishForm();

  const [clearModalOpen, setClearModalOpen] = useState(false);

  return (
    <div className="wl-grid-paper flex flex-1 flex-col py-8 sm:py-12">
      <Container className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent underline-offset-4 hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>{t.send.backHome}</span>
          </Link>
        </div>

        {/* S02 Hi-Fi 2-column layout */}
        <div className="grid items-start gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12">
          {/* Left column: illustration & privacy notice */}
          <div className="space-y-6">
            <div className="flex justify-center lg:justify-start">
              <Image
                src={ASSETS.illustrations.postboxLetter.src}
                alt=""
                width={ASSETS.illustrations.postboxLetter.width}
                height={ASSETS.illustrations.postboxLetter.height}
                priority
                sizes="(max-width: 1024px) 70vw, 320px"
                className="wl-decor-lift h-auto w-56 max-w-full select-none object-contain sm:w-72 lg:w-80"
              />
            </div>

            <Card className="space-y-3 border border-border">
              <h2 className="font-heading text-lg font-bold text-ink">
                {t.send.privacyTitle}
              </h2>
              <ul className="space-y-2 text-sm leading-relaxed text-ink">
                {t.send.privacyPoints.map((point) => (
                  <li key={point} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-2 size-1.5 shrink-0 rounded-full bg-accent"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          {/* Right column: form */}
          <Card className="border border-border bg-page">
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
              className="space-y-5"
            >
              <h1 className="font-heading text-3xl font-black text-ink">
                {t.send.pageTitle}
              </h1>

              {formError ? (
                <div
                  role="alert"
                  className="rounded-[var(--radius-control)] border border-error/50 bg-card/60 px-4 py-3 text-sm font-medium text-error"
                >
                  {formError}
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Input
                  name="title"
                  label={t.send.fields.titleLabel}
                  required
                  placeholder={t.send.fields.titlePlaceholder}
                  value={values.title}
                  onChange={(e) => updateField("title", e.target.value)}
                  error={fieldErrors.title}
                />
                <div className="flex justify-end">
                  <CharacterCounter
                    value={values.title}
                    max={WISH_LIMITS.titleMax}
                  />
                </div>
              </div>

              <Textarea
                name="message"
                label={t.send.fields.messageLabel}
                required
                rows={4}
                placeholder={t.send.fields.messagePlaceholder}
                value={values.message}
                onChange={(e) => updateField("message", e.target.value)}
                error={fieldErrors.message}
                counter={
                  <CharacterCounter
                    value={values.message}
                    max={WISH_LIMITS.messageMax}
                  />
                }
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Input
                    name="sender_nickname"
                    label={t.send.fields.senderNicknameLabel}
                    required
                    placeholder={t.send.fields.senderNicknamePlaceholder}
                    value={values.sender_nickname}
                    onChange={(e) =>
                      updateField("sender_nickname", e.target.value)
                    }
                    error={fieldErrors.sender_nickname}
                  />
                  <div className="flex justify-end">
                    <CharacterCounter
                      value={values.sender_nickname}
                      max={WISH_LIMITS.nicknameMax}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Input
                    name="sender_real_name"
                    label={t.send.fields.senderRealNameLabel}
                    required
                    placeholder={t.send.fields.senderRealNamePlaceholder}
                    value={values.sender_real_name}
                    onChange={(e) =>
                      updateField("sender_real_name", e.target.value)
                    }
                    error={fieldErrors.sender_real_name}
                  />
                  <div className="flex justify-end">
                    <CharacterCounter
                      value={values.sender_real_name}
                      max={WISH_LIMITS.realNameMax}
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Input
                    name="recipient_nickname"
                    label={t.send.fields.recipientNicknameLabel}
                    required
                    placeholder={t.send.fields.recipientNicknamePlaceholder}
                    value={values.recipient_nickname}
                    onChange={(e) =>
                      updateField("recipient_nickname", e.target.value)
                    }
                    error={fieldErrors.recipient_nickname}
                  />
                  <div className="flex justify-end">
                    <CharacterCounter
                      value={values.recipient_nickname}
                      max={WISH_LIMITS.nicknameMax}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Input
                    name="recipient_real_name"
                    label={t.send.fields.recipientRealNameLabel}
                    required
                    placeholder={t.send.fields.recipientRealNamePlaceholder}
                    value={values.recipient_real_name}
                    onChange={(e) =>
                      updateField("recipient_real_name", e.target.value)
                    }
                    error={fieldErrors.recipient_real_name}
                  />
                  <div className="flex justify-end">
                    <CharacterCounter
                      value={values.recipient_real_name}
                      max={WISH_LIMITS.realNameMax}
                    />
                  </div>
                </div>
              </div>

              <Input
                name="recipient_email"
                type="email"
                label={t.send.fields.recipientEmailLabel}
                placeholder={t.send.fields.recipientEmailPlaceholder}
                hint={t.send.fields.recipientEmailHint}
                value={values.recipient_email}
                onChange={(e) => updateField("recipient_email", e.target.value)}
                error={fieldErrors.recipient_email}
              />

              <Checkbox
                name="sender_consent_reveal"
                label={t.send.fields.consentLabel}
                description={t.send.fields.consentHint}
                checked={values.sender_consent_reveal}
                onChange={(e) =>
                  updateField("sender_consent_reveal", e.target.checked)
                }
                error={fieldErrors.sender_consent_reveal}
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={submitting || !hasAnyContent}
                  onClick={() => setClearModalOpen(true)}
                >
                  {t.send.clearButton}
                </Button>

                <Button
                  type="submit"
                  variant="primary"
                  loading={submitting}
                  loadingLabel={t.send.submittingButton}
                >
                  {t.send.submitButton}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      </Container>

      <Modal
        open={clearModalOpen}
        onClose={() => setClearModalOpen(false)}
        title={t.send.clearModalTitle}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setClearModalOpen(false)}
            >
              {t.send.clearModalCancel}
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                clearDraft();
                setClearModalOpen(false);
              }}
            >
              {t.send.clearModalConfirm}
            </Button>
          </>
        }
      >
        <p>{t.send.clearModalBody}</p>
      </Modal>
    </div>
  );
}
