"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { Button, Checkbox, Modal, Textarea } from "@/components/ui";
import type {
  AdminSubmissionDetail,
  AdminSubmissionReviewAction,
  AdminSubmissionReviewRequest,
} from "@/shared/contracts";

function DetailBody({
  detail,
  busy,
  onReview,
}: {
  detail: AdminSubmissionDetail;
  busy: boolean;
  onReview: (
    id: string,
    payload: AdminSubmissionReviewRequest,
  ) => Promise<AdminSubmissionDetail>;
}) {
  const { t } = useLanguage();
  const [note, setNote] = useState(detail.review_note ?? "");
  const [identityVerified, setIdentityVerified] = useState(
    detail.identity_verification === "verified_by_btc",
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isTerminal = detail.status === "APPROVED" || detail.status === "REJECTED";

  const handleAction = async (action: AdminSubmissionReviewAction) => {
    setError(null);
    setFeedback(null);
    try {
      await onReview(detail.id, {
        action,
        version: detail.version,
        note: note.trim() || undefined,
        identity_verified: identityVerified,
      });
      setFeedback(t.admin.submissions.reviewSuccess);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.ui.errorDescription);
    }
  };

  return (
    <div className="max-h-[75vh] space-y-5 overflow-y-auto pr-1 text-sm">
      <section className="space-y-1.5 rounded-[var(--radius-control)] border border-border bg-page p-3">
        <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-accent">
          {t.admin.submissions.studentInfoHeading}
        </h3>
        <p className="font-semibold text-ink">
          {detail.full_name} · MSSV:{" "}
          <code className="font-mono">{detail.mssv}</code> ·{" "}
          {detail.class_name}
        </p>
        <p className="text-xs text-ink-muted">
          {detail.selected_elective} · {detail.status} (v{detail.version}) ·{" "}
          {detail.identity_verification === "verified_by_btc"
            ? t.admin.submissions.verifiedBadge
            : t.admin.submissions.unverifiedBadge}
        </p>
      </section>

      {detail.duplicate_matches.length > 0 ? (
        <section className="space-y-2 rounded-[var(--radius-control)] border border-error/50 bg-error/5 p-3">
          <div className="flex items-center gap-2 font-bold text-error">
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            <h3>{t.admin.submissions.duplicateAlertHeading}</h3>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-xs text-ink">
            {detail.duplicate_matches.map((m, idx) => (
              <li key={`${m.submission_id}-${idx}`}>
                {m.reason} — {m.receipt_code} ({m.status})
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="space-y-2">
        <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-accent">
          {t.admin.submissions.answersHeading}
        </h3>
        <div className="rounded-[var(--radius-control)] border border-border bg-page p-3 text-xs leading-relaxed text-ink">
          <p className="font-semibold text-ink-muted">
            {t.warmWinter.m02PromptLabel}
          </p>
          <p>{detail.m02_answer}</p>
          {detail.m04_reason ? (
            <div className="mt-2 border-t border-border/60 pt-2">
              <p className="font-semibold text-ink-muted">
                {t.challenge.m04ReasonLabel}
              </p>
              <p>{detail.m04_reason}</p>
            </div>
          ) : null}
        </div>
      </section>

      <section className="space-y-2">
        <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-accent">
          {t.admin.submissions.evidenceHeading}
        </h3>
        <div className="grid gap-3 sm:grid-cols-3">
          {detail.evidence_files.map((file) => (
            <a
              key={file.id}
              href={file.preview_url}
              target="_blank"
              rel="noopener noreferrer"
              className="group block space-y-1 rounded-[var(--radius-control)] border border-border bg-page p-2 hover:border-accent"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={file.preview_url}
                alt={file.mission}
                className="h-32 w-full rounded object-cover"
              />
              <p className="text-[11px] font-semibold text-ink">
                {file.mission} · {Math.round(file.byte_size / 1024)} KB
              </p>
            </a>
          ))}
        </div>
      </section>

      {!isTerminal ? (
        <section className="space-y-3 border-t border-border pt-3">
          <Checkbox
            id="admin-identity-check"
            label={t.admin.submissions.identityCheckLabel}
            checked={identityVerified}
            onChange={(e) => setIdentityVerified(e.target.checked)}
          />
          <Textarea
            id="admin-review-note"
            label={t.admin.submissions.noteLabel}
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t.admin.submissions.notePlaceholder}
          />

          {error ? (
            <p role="alert" className="text-xs font-semibold text-error">
              {error}
            </p>
          ) : null}
          {feedback ? (
            <p role="status" className="flex items-center gap-1.5 text-xs font-semibold text-success">
              <CheckCircle2 className="size-4" aria-hidden="true" />
              <span>{feedback}</span>
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="primary"
              loading={busy}
              disabled={busy}
              onClick={() => void handleAction("APPROVE")}
            >
              {t.admin.submissions.approveButton}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              loading={busy}
              disabled={busy}
              onClick={() => void handleAction("NEEDS_REVISION")}
            >
              {t.admin.submissions.revisionButton}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              loading={busy}
              disabled={busy}
              onClick={() => void handleAction("REJECT")}
            >
              {t.admin.submissions.rejectButton}
            </Button>
          </div>
        </section>
      ) : null}

      {detail.review_events.length > 0 ? (
        <section className="space-y-1.5 border-t border-border pt-3">
          <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-ink-muted">
            {t.admin.submissions.auditHeading}
          </h3>
          <ul className="space-y-1 text-xs text-ink-muted">
            {detail.review_events.map((ev) => (
              <li key={ev.id}>
                {ev.from_status} → {ev.to_status}
                {ev.note ? ` (${ev.note})` : ""}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

export function AdminSubmissionDetailModal({
  detail,
  busy,
  onClose,
  onReview,
}: {
  detail: AdminSubmissionDetail | null;
  busy: boolean;
  onClose: () => void;
  onReview: (
    id: string,
    payload: AdminSubmissionReviewRequest,
  ) => Promise<AdminSubmissionDetail>;
}) {
  const { t } = useLanguage();
  if (!detail) return null;

  return (
    <Modal
      open={Boolean(detail)}
      onClose={onClose}
      title={`${t.admin.submissions.detailTitle} · ${detail.receipt_code}`}
    >
      <DetailBody
        key={`${detail.id}-${detail.version}`}
        detail={detail}
        busy={busy}
        onReview={onReview}
      />
    </Modal>
  );
}
