-- ============================================================================
-- Migration 004: Independent Recipient Consent Tokens + Bounded Report RPC
-- ============================================================================

-- 1. Recipient consent verification tokens (hashed at rest, single-use, 30d TTL)
CREATE TABLE IF NOT EXISTS public.recipient_consent_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wish_id uuid NOT NULL REFERENCES public.wishes(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz NULL,
  decision text NULL CHECK (decision IN ('verified', 'declined')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_recipient_consent_tokens_wish
  ON public.recipient_consent_tokens (wish_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_recipient_consent_tokens_expires
  ON public.recipient_consent_tokens (expires_at);

-- Strict Deny-All RLS: service_role / SECURITY DEFINER RPCs only
ALTER TABLE public.recipient_consent_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipient_consent_tokens FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.recipient_consent_tokens FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.recipient_consent_tokens TO service_role;

-- 2. Bounded server-side pagination for open reported wishes (replaces full-table scan)
CREATE OR REPLACE FUNCTION public.rpc_list_open_reported_wishes(
  p_limit integer,
  p_cursor_ts timestamptz DEFAULT NULL,
  p_cursor_wish_id uuid DEFAULT NULL
)
RETURNS TABLE(
  wish_id uuid,
  latest_reported_at timestamptz,
  open_report_count integer
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH grouped AS (
    SELECT
      r.wish_id,
      max(r.created_at) AS latest_reported_at,
      count(*)::integer AS open_report_count
    FROM public.reports r
    WHERE r.status = 'open'
    GROUP BY r.wish_id
  )
  SELECT
    g.wish_id,
    g.latest_reported_at,
    g.open_report_count
  FROM grouped g
  WHERE
    p_cursor_ts IS NULL
    OR g.latest_reported_at < p_cursor_ts
    OR (g.latest_reported_at = p_cursor_ts AND g.wish_id < p_cursor_wish_id)
  ORDER BY g.latest_reported_at DESC, g.wish_id DESC
  LIMIT GREATEST(1, LEAST(p_limit, 100));
$$;

-- 3. Atomic recipient email consent verification/decline
--    NOTE: Confirming only marks recipient_consent_status = 'verified'.
--    Public reveal still depends strictly on REVEAL_AT_ISO (Christmas 2026-12-24 00:00 ICT).
CREATE OR REPLACE FUNCTION public.rpc_respond_recipient_consent(
  p_token_hash text,
  p_decision text
)
RETURNS TABLE(
  result_code text,
  consent_status text,
  wish_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tok public.recipient_consent_tokens%ROWTYPE;
  v_wish public.wishes%ROWTYPE;
BEGIN
  IF p_decision NOT IN ('verified', 'declined') THEN
    RETURN QUERY SELECT 'INVALID_DECISION'::text, NULL::text, NULL::uuid;
    RETURN;
  END IF;

  SELECT *
  INTO v_tok
  FROM public.recipient_consent_tokens
  WHERE token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_FOUND'::text, NULL::text, NULL::uuid;
    RETURN;
  END IF;

  SELECT *
  INTO v_wish
  FROM public.wishes
  WHERE id = v_tok.wish_id
  FOR UPDATE;

  IF NOT FOUND OR v_wish.status = 'deleted' THEN
    RETURN QUERY SELECT 'NOT_FOUND'::text, NULL::text, NULL::uuid;
    RETURN;
  END IF;

  IF v_tok.used_at IS NOT NULL THEN
    RETURN QUERY SELECT 'ALREADY_USED'::text, v_wish.recipient_consent_status, v_wish.id;
    RETURN;
  END IF;

  IF v_tok.expires_at < now() THEN
    RETURN QUERY SELECT 'EXPIRED'::text, v_wish.recipient_consent_status, v_wish.id;
    RETURN;
  END IF;

  IF v_wish.recipient_consent_status <> 'pending' THEN
    UPDATE public.recipient_consent_tokens
    SET used_at = now()
    WHERE id = v_tok.id AND used_at IS NULL;

    RETURN QUERY SELECT 'ALREADY_DECIDED'::text, v_wish.recipient_consent_status, v_wish.id;
    RETURN;
  END IF;

  UPDATE public.wishes
  SET recipient_consent_status = p_decision
  WHERE id = v_wish.id;

  UPDATE public.recipient_consent_tokens
  SET used_at = COALESCE(used_at, now()),
      decision = CASE WHEN id = v_tok.id THEN p_decision ELSE decision END
  WHERE wish_id = v_wish.id
    AND used_at IS NULL;

  INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, metadata)
  VALUES (
    'recipient_email_token',
    'recipient_consent.' || p_decision,
    'wish',
    v_wish.id::text,
    jsonb_build_object(
      'from_status', v_wish.recipient_consent_status,
      'to_status', p_decision
    )
  );

  RETURN QUERY SELECT 'OK'::text, p_decision, v_wish.id;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_list_open_reported_wishes(integer, timestamptz, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rpc_respond_recipient_consent(text, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.rpc_list_open_reported_wishes(integer, timestamptz, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.rpc_respond_recipient_consent(text, text) TO service_role;
