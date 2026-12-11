"use client";

import { useRef, useState } from "react";
import { ImagePlus, RefreshCw, Trash2 } from "lucide-react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { Button } from "@/components/ui";
import type { EvidenceFileSummary, MissionId } from "@/shared/contracts";
import { prepareEvidenceImage } from "./image-resize";

export function EvidenceSlotUploader({
  mission,
  label,
  file,
  disabled,
  onUpload,
  onRemove,
}: {
  mission: MissionId;
  label: string;
  file?: EvidenceFileSummary;
  disabled?: boolean;
  onUpload: (
    mission: MissionId,
    file: File,
    previewDataUrl?: string,
  ) => Promise<EvidenceFileSummary>;
  onRemove: (mission: MissionId, fileId: string) => Promise<void>;
}) {
  const { t } = useLanguage();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const previewSrc = localPreview || file?.preview_url || null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked) return;

    setBusy(true);
    setError(null);
    try {
      const prepared = await prepareEvidenceImage(
        picked,
        t.challenge.submit.heicError,
      );
      setLocalPreview(prepared.previewDataUrl);
      await onUpload(mission, prepared.file, prepared.previewDataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.ui.errorDescription);
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    if (!file || busy || disabled) return;
    setBusy(true);
    setError(null);
    try {
      await onRemove(mission, file.id);
      setLocalPreview(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.ui.errorDescription);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      data-testid={`evidence-slot-${mission}`}
      className="space-y-3 rounded-[var(--radius-card)] border border-border bg-page p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-heading text-sm font-bold text-ink">{label}</p>
        {file ? (
          <span className="text-xs font-semibold text-success">
            {Math.round(file.byte_size / 1024)} KB · {file.width}×{file.height}
          </span>
        ) : null}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={disabled || busy}
        onChange={(e) => void handleFileChange(e)}
        aria-label={label}
        className="sr-only"
      />

      {previewSrc ? (
        <div className="space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewSrc}
            alt={label}
            className="max-h-56 w-auto rounded-[var(--radius-control)] border border-border bg-card object-contain"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={disabled || busy}
              onClick={() => inputRef.current?.click()}
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              <span>{t.challenge.submit.replaceImageButton}</span>
            </Button>
            {file ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={disabled || busy}
                onClick={() => void handleRemove()}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                <span>{t.challenge.submit.removeImageButton}</span>
              </Button>
            ) : null}
          </div>
        </div>
      ) : (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={disabled || busy}
          loading={busy}
          onClick={() => inputRef.current?.click()}
        >
          <ImagePlus className="size-4" aria-hidden="true" />
          <span>
            {busy
              ? t.challenge.submit.uploadingLabel
              : t.challenge.submit.chooseImageButton}
          </span>
        </Button>
      )}

      {error ? (
        <p role="alert" className="text-xs font-semibold text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
