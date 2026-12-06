-- ============================================================================
-- Migration 001: Initial Schema for VNU-IS Winter Lights 2026
-- Aligned with confirmed FE/Lead API Contract (shared/contracts/)
-- PostgreSQL / Supabase
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Automatic updated_at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. wishes
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.wishes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 100),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 300),
  sender_nickname text NOT NULL CHECK (char_length(sender_nickname) BETWEEN 1 AND 30),
  sender_real_name text NOT NULL CHECK (char_length(sender_real_name) BETWEEN 1 AND 50),
  recipient_nickname text NOT NULL CHECK (char_length(recipient_nickname) BETWEEN 1 AND 30),
  recipient_real_name text NOT NULL CHECK (char_length(recipient_real_name) BETWEEN 1 AND 50),
  recipient_email text NULL CHECK (
    recipient_email IS NULL OR char_length(recipient_email) BETWEEN 3 AND 254
  ),
  has_recipient_email boolean GENERATED ALWAYS AS (recipient_email IS NOT NULL) STORED,
  sender_consent_reveal boolean NOT NULL CHECK (sender_consent_reveal = true),
  recipient_consent_status text NOT NULL DEFAULT 'not_requested' CHECK (
    recipient_consent_status IN ('not_requested', 'pending', 'verified', 'declined')
  ),
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'approved', 'rejected', 'hidden', 'deleted')
  ),
  like_count integer NOT NULL DEFAULT 0 CHECK (like_count >= 0),
  idempotency_key text NOT NULL UNIQUE CHECK (
    char_length(idempotency_key) BETWEEN 8 AND 128
  ),
  idempotency_request_hash text NOT NULL CHECK (
    char_length(idempotency_request_hash) = 64
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz NULL,
  deleted_at timestamptz NULL
);

DROP TRIGGER IF EXISTS trg_wishes_updated_at ON public.wishes;
CREATE TRIGGER trg_wishes_updated_at
  BEFORE UPDATE ON public.wishes
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. likes (one like per wish per browser visitor token hash)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.likes (
  wish_id uuid NOT NULL REFERENCES public.wishes(id) ON DELETE CASCADE,
  visitor_hash text NOT NULL CHECK (char_length(visitor_hash) = 64),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (wish_id, visitor_hash)
);

-- ----------------------------------------------------------------------------
-- 3. reports (admin-only visibility; reporter_hash NEVER exposed)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wish_id uuid NOT NULL REFERENCES public.wishes(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (
    reason IN ('attack', 'spam', 'privacy', 'inappropriate', 'other')
  ),
  details text NULL CHECK (
    details IS NULL OR char_length(details) BETWEEN 1 AND 300
  ),
  reporter_hash text NOT NULL CHECK (char_length(reporter_hash) = 64),
  idempotency_key text NOT NULL UNIQUE CHECK (
    char_length(idempotency_key) BETWEEN 8 AND 128
  ),
  idempotency_request_hash text NOT NULL CHECK (
    char_length(idempotency_request_hash) = 64
  ),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  resolution_action text NULL CHECK (
    resolution_action IS NULL OR resolution_action IN ('retain', 'hide', 'delete')
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz NULL,
  CONSTRAINT chk_reports_other_requires_details CHECK (
    reason <> 'other' OR details IS NOT NULL
  )
);

-- ----------------------------------------------------------------------------
-- 4. admin_allowlist (maps Supabase Auth users + supports username OR email)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_allowlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid UNIQUE NULL,
  username text NOT NULL CHECK (char_length(username) BETWEEN 1 AND 64),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 254),
  role text NOT NULL DEFAULT 'admin' CHECK (role = 'admin'),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_admin_allowlist_updated_at ON public.admin_allowlist;
CREATE TRIGGER trg_admin_allowlist_updated_at
  BEFORE UPDATE ON public.admin_allowlist
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. audit_logs (minimal actor/action/target/time — NEVER store PII/names/email)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id text NOT NULL,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 6. rate_limits (short-lived hashed counters; no raw IPs persisted)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rate_limits (
  bucket_key text NOT NULL CHECK (char_length(bucket_key) BETWEEN 1 AND 128),
  window_start timestamptz NOT NULL,
  request_count integer NOT NULL DEFAULT 1 CHECK (request_count >= 1),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (bucket_key, window_start)
);
