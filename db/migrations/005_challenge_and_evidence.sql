-- ============================================================================
-- Migration 005: Winter Lights Challenge & Private Evidence Storage (Additive)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.challenge_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key text NOT NULL DEFAULT 'winter-lights-2026',
  owner_token_hash text NOT NULL UNIQUE CHECK (char_length(owner_token_hash) = 64),
  selected_elective text NOT NULL DEFAULT 'M04' CHECK (selected_elective IN ('M03', 'M04')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_challenge_drafts_updated_at ON public.challenge_drafts;
CREATE TRIGGER trg_challenge_drafts_updated_at
  BEFORE UPDATE ON public.challenge_drafts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.challenge_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  draft_id uuid NOT NULL REFERENCES public.challenge_drafts(id) ON DELETE CASCADE,
  mission text NOT NULL CHECK (mission IN ('M01', 'M02', 'M03', 'M04')),
  action_ref text NOT NULL CHECK (char_length(action_ref) BETWEEN 1 AND 128),
  proof_strength text NOT NULL CHECK (proof_strength IN ('server_receipt', 'manual_screenshot')),
  short_answer text NULL CHECK (short_answer IS NULL OR char_length(short_answer) BETWEEN 10 AND 300),
  completed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (draft_id, mission)
);

CREATE TABLE IF NOT EXISTS public.challenge_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  draft_id uuid NOT NULL UNIQUE REFERENCES public.challenge_drafts(id) ON DELETE RESTRICT,
  event_key text NOT NULL DEFAULT 'winter-lights-2026',
  receipt_code text NOT NULL UNIQUE CHECK (char_length(receipt_code) BETWEEN 6 AND 32),
  recovery_secret_hash text NOT NULL CHECK (char_length(recovery_secret_hash) = 64),
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 80),
  mssv text NOT NULL CHECK (char_length(mssv) BETWEEN 4 AND 24),
  normalized_mssv text NOT NULL CHECK (char_length(normalized_mssv) BETWEEN 4 AND 24),
  class_name text NOT NULL CHECK (char_length(class_name) BETWEEN 2 AND 40),
  selected_elective text NOT NULL CHECK (selected_elective IN ('M03', 'M04')),
  m02_answer text NOT NULL CHECK (char_length(m02_answer) BETWEEN 10 AND 300),
  m04_reason text NULL CHECK (m04_reason IS NULL OR char_length(m04_reason) BETWEEN 10 AND 300),
  consent_accepted boolean NOT NULL CHECK (consent_accepted = true),
  policy_version text NOT NULL DEFAULT '2026.1',
  status text NOT NULL DEFAULT 'SUBMITTED' CHECK (
    status IN ('SUBMITTED', 'APPROVED', 'NEEDS_REVISION', 'REJECTED')
  ),
  identity_verification text NOT NULL DEFAULT 'self_reported' CHECK (
    identity_verification IN ('self_reported', 'verified_by_btc')
  ),
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  review_note text NULL CHECK (review_note IS NULL OR char_length(review_note) BETWEEN 5 AND 500),
  revision_slots text[] NOT NULL DEFAULT '{}'::text[],
  idempotency_key text NOT NULL UNIQUE CHECK (char_length(idempotency_key) BETWEEN 8 AND 128),
  idempotency_request_hash text NOT NULL CHECK (char_length(idempotency_request_hash) = 64),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_challenge_submissions_updated_at ON public.challenge_submissions;
CREATE TRIGGER trg_challenge_submissions_updated_at
  BEFORE UPDATE ON public.challenge_submissions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Enforce at most ONE approved submission per student/event transactionally
CREATE UNIQUE INDEX IF NOT EXISTS idx_challenge_submissions_one_approved
  ON public.challenge_submissions (event_key, normalized_mssv)
  WHERE status = 'APPROVED';

CREATE INDEX IF NOT EXISTS idx_challenge_submissions_status_submitted
  ON public.challenge_submissions (status, submitted_at DESC);

CREATE INDEX IF NOT EXISTS idx_challenge_submissions_norm_mssv
  ON public.challenge_submissions (event_key, normalized_mssv);

CREATE TABLE IF NOT EXISTS public.challenge_evidence_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  draft_id uuid NOT NULL REFERENCES public.challenge_drafts(id) ON DELETE CASCADE,
  submission_id uuid NULL REFERENCES public.challenge_submissions(id) ON DELETE SET NULL,
  mission text NOT NULL CHECK (mission IN ('M01', 'M02', 'M03', 'M04')),
  object_key text NOT NULL UNIQUE CHECK (char_length(object_key) BETWEEN 8 AND 180),
  mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  byte_size integer NOT NULL CHECK (byte_size > 0 AND byte_size <= 2097152),
  width integer NOT NULL CHECK (width >= 64 AND width <= 8192),
  height integer NOT NULL CHECK (height >= 64 AND height <= 8192),
  sha256 text NOT NULL CHECK (char_length(sha256) = 64),
  is_active boolean NOT NULL DEFAULT true,
  uploaded_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_challenge_evidence_active_slot
  ON public.challenge_evidence_files (draft_id, mission)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_challenge_evidence_sha256
  ON public.challenge_evidence_files (sha256);

CREATE TABLE IF NOT EXISTS public.challenge_review_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES public.challenge_submissions(id) ON DELETE CASCADE,
  actor_id text NOT NULL,
  from_status text NOT NULL,
  to_status text NOT NULL,
  note text NULL,
  identity_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- RLS: fail-closed for anon and authenticated; server service-role only
ALTER TABLE public.challenge_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_evidence_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_review_events ENABLE ROW LEVEL SECURITY;
