"use client";

import Image from "next/image";
import { useLanguage } from "@/components/providers/LanguageProvider";
import {
  Button,
  CharacterCounter,
  Modal,
  Textarea,
} from "@/components/ui";
import { ASSETS } from "@/lib/assets";
import {
  REPORT_LIMITS,
  REPORT_REASONS,
  type PublicWishItem,
} from "@/shared/contracts";
import { useReportWish } from "./useReportWish";

export interface ReportModalProps {
  wish: PublicWishItem | null;
  onClose: () => void;
}

export function ReportModal({ wish, onClose }: ReportModalProps) {
  const { t } = useLanguage();
  const {
    reason,
    details,
    fieldError,
    submitError,
    submitting,
    submitted,
    reset,
    changeReason,
    changeDetails,
    submit,
  } = useReportWish();

  const handleClose = () => {
    reset();
    onClose();
  };

  return (
    <Modal
      open={wish !== null}
      onClose={handleClose}
      title={t.report.modalTitle}
      footer={
        submitted ? (
          <Button variant="primary" onClick={handleClose}>
            {t.ui.close}
          </Button>
        ) : (
          <>
            <Button
              variant="ghost"
              disabled={submitting}
              onClick={handleClose}
            >
              {t.report.cancel}
            </Button>
            <Button
              variant="primary"
              loading={submitting}
              loadingLabel={t.report.submitting}
              onClick={() => {
                if (wish) {
                  void submit(wish.id);
                }
              }}
            >
              {t.report.submit}
            </Button>
          </>
        )
      }
    >
      {submitted ? (
        <div className="flex flex-col items-center space-y-3 py-4 text-center">
          <Image
            src={ASSETS.illustrations.reportReceived.src}
            alt=""
            width={ASSETS.illustrations.reportReceived.width}
            height={ASSETS.illustrations.reportReceived.height}
            sizes="112px"
            className="wl-decor-lift h-auto w-28 select-none object-contain"
          />
          <h3 className="font-heading text-lg font-bold text-ink">
            {t.report.successTitle}
          </h3>
          <p className="text-sm text-ink-muted">{t.report.successBody}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {submitError ? (
            <p
              role="alert"
              className="rounded-[var(--radius-control)] border border-error/50 bg-card/60 px-3 py-2 text-xs font-medium text-error"
            >
              {submitError}
            </p>
          ) : null}

          <fieldset className="space-y-2">
            <legend className="sr-only">{t.report.modalTitle}</legend>
            {REPORT_REASONS.map((item) => (
              <label
                key={item}
                className="flex min-h-11 cursor-pointer items-center gap-3 rounded-[var(--radius-control)] px-2 py-1.5 text-sm hover:bg-card/50"
              >
                <input
                  type="radio"
                  name="report-reason"
                  value={item}
                  checked={reason === item}
                  onChange={() => changeReason(item)}
                  className="size-4 accent-primary"
                />
                <span>{t.report.reasons[item]}</span>
              </label>
            ))}
          </fieldset>

          <Textarea
            name="report-details"
            label={t.report.detailsLabel}
            required={reason === "other"}
            rows={3}
            placeholder={t.report.detailsPlaceholder}
            value={details}
            onChange={(e) => changeDetails(e.target.value)}
            error={fieldError ?? undefined}
            counter={
              <CharacterCounter
                value={details}
                max={REPORT_LIMITS.detailsMax}
              />
            }
          />
        </div>
      )}
    </Modal>
  );
}
