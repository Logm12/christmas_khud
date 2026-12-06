-- ============================================================================
-- Migration 003: Atomic PostgreSQL RPC Functions
-- All functions are restricted to service_role only.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Atomic idempotent PUT like
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_put_like(
  p_wish_id uuid,
  p_visitor_hash text
)
RETURNS TABLE(found boolean, liked boolean, like_count integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
BEGIN
  PERFORM 1
  FROM public.wishes
  WHERE id = p_wish_id
    AND status = 'approved'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, false, 0;
    RETURN;
  END IF;

  INSERT INTO public.likes (wish_id, visitor_hash)
  VALUES (p_wish_id, p_visitor_hash)
  ON CONFLICT (wish_id, visitor_hash) DO NOTHING;

  SELECT count(*)::integer
  INTO v_count
  FROM public.likes
  WHERE wish_id = p_wish_id;

  UPDATE public.wishes
  SET like_count = v_count
  WHERE id = p_wish_id;

  RETURN QUERY SELECT true, true, v_count;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Atomic idempotent DELETE like
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_delete_like(
  p_wish_id uuid,
  p_visitor_hash text
)
RETURNS TABLE(found boolean, liked boolean, like_count integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
BEGIN
  PERFORM 1
  FROM public.wishes
  WHERE id = p_wish_id
    AND status = 'approved'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, false, 0;
    RETURN;
  END IF;

  DELETE FROM public.likes
  WHERE wish_id = p_wish_id
    AND visitor_hash = p_visitor_hash;

  SELECT count(*)::integer
  INTO v_count
  FROM public.likes
  WHERE wish_id = p_wish_id;

  UPDATE public.wishes
  SET like_count = v_count
  WHERE id = p_wish_id;

  RETURN QUERY SELECT true, false, v_count;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. Atomic wish moderation with strict state machine + soft-delete redaction
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_moderate_wish(
  p_wish_id uuid,
  p_action text,
  p_actor_id text
)
RETURNS TABLE(result_code text, new_status text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_status text;
  v_next_status text;
BEGIN
  SELECT status
  INTO v_current_status
  FROM public.wishes
  WHERE id = p_wish_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_FOUND'::text, NULL::text;
    RETURN;
  END IF;

  IF p_action = 'approve' AND v_current_status IN ('pending', 'hidden') THEN
    v_next_status := 'approved';
  ELSIF p_action = 'reject' AND v_current_status = 'pending' THEN
    v_next_status := 'rejected';
  ELSIF p_action = 'hide' AND v_current_status = 'approved' THEN
    v_next_status := 'hidden';
  ELSIF p_action = 'delete' AND v_current_status IN ('pending', 'approved', 'hidden', 'rejected') THEN
    v_next_status := 'deleted';
  ELSE
    RETURN QUERY SELECT 'CONFLICT'::text, v_current_status;
    RETURN;
  END IF;

  IF v_next_status = 'approved' THEN
    UPDATE public.wishes
    SET status = 'approved',
        published_at = COALESCE(published_at, now())
    WHERE id = p_wish_id;
  ELSIF v_next_status = 'deleted' THEN
    -- Soft-delete and scrub all PII/content while keeping FK + audit integrity
    UPDATE public.wishes
    SET status = 'deleted',
        deleted_at = now(),
        title = '[deleted]',
        message = '[deleted]',
        sender_nickname = '[deleted]',
        sender_real_name = '[deleted]',
        recipient_nickname = '[deleted]',
        recipient_real_name = '[deleted]',
        recipient_email = NULL,
        recipient_consent_status = 'declined'
    WHERE id = p_wish_id;

    UPDATE public.reports
    SET status = 'resolved',
        resolution_action = 'delete',
        resolved_at = now()
    WHERE wish_id = p_wish_id
      AND status = 'open';
  ELSE
    UPDATE public.wishes
    SET status = v_next_status
    WHERE id = p_wish_id;
  END IF;

  INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, metadata)
  VALUES (
    p_actor_id,
    'wish.' || p_action,
    'wish',
    p_wish_id::text,
    jsonb_build_object(
      'from_status', v_current_status,
      'to_status', v_next_status
    )
  );

  RETURN QUERY SELECT 'OK'::text, v_next_status;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. Atomic report resolution (wish update + close all open reports + audit)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_resolve_wish_reports(
  p_wish_id uuid,
  p_action text,
  p_actor_id text
)
RETURNS TABLE(result_code text, wish_status text, resolved_count integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_status text;
  v_next_status text;
  v_open_count integer;
BEGIN
  IF p_action NOT IN ('retain', 'hide', 'delete') THEN
    RETURN QUERY SELECT 'INVALID_ACTION'::text, NULL::text, 0;
    RETURN;
  END IF;

  SELECT status
  INTO v_current_status
  FROM public.wishes
  WHERE id = p_wish_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_FOUND'::text, NULL::text, 0;
    RETURN;
  END IF;

  IF v_current_status = 'deleted' THEN
    RETURN QUERY SELECT 'CONFLICT'::text, v_current_status, 0;
    RETURN;
  END IF;

  SELECT count(*)::integer
  INTO v_open_count
  FROM public.reports
  WHERE wish_id = p_wish_id
    AND status = 'open';

  IF v_open_count = 0 THEN
    RETURN QUERY SELECT 'CONFLICT'::text, v_current_status, 0;
    RETURN;
  END IF;

  IF p_action = 'retain' THEN
    v_next_status := v_current_status;
  ELSIF p_action = 'hide' THEN
    v_next_status := 'hidden';
    UPDATE public.wishes
    SET status = 'hidden'
    WHERE id = p_wish_id;
  ELSIF p_action = 'delete' THEN
    v_next_status := 'deleted';
    UPDATE public.wishes
    SET status = 'deleted',
        deleted_at = now(),
        title = '[deleted]',
        message = '[deleted]',
        sender_nickname = '[deleted]',
        sender_real_name = '[deleted]',
        recipient_nickname = '[deleted]',
        recipient_real_name = '[deleted]',
        recipient_email = NULL,
        recipient_consent_status = 'declined'
    WHERE id = p_wish_id;
  END IF;

  UPDATE public.reports
  SET status = 'resolved',
      resolution_action = p_action,
      resolved_at = now()
  WHERE wish_id = p_wish_id
    AND status = 'open';

  INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, metadata)
  VALUES (
    p_actor_id,
    'report.' || p_action,
    'wish',
    p_wish_id::text,
    jsonb_build_object(
      'from_status', v_current_status,
      'to_status', v_next_status,
      'resolved_count', v_open_count
    )
  );

  RETURN QUERY SELECT 'OK'::text, v_next_status, v_open_count;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Atomic Postgres-backed rate limiter (no external Redis needed for MVP)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_check_rate_limit(
  p_bucket_key text,
  p_window_seconds integer,
  p_max_requests integer
)
RETURNS TABLE(allowed boolean, current_count integer, retry_after_seconds integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now timestamptz := now();
  v_epoch bigint := floor(extract(epoch FROM v_now))::bigint;
  v_window_epoch bigint := (v_epoch / p_window_seconds) * p_window_seconds;
  v_window_start timestamptz := to_timestamp(v_window_epoch);
  v_expires_at timestamptz := to_timestamp(v_window_epoch + p_window_seconds);
  v_count integer;
  v_retry integer;
BEGIN
  DELETE FROM public.rate_limits
  WHERE expires_at < v_now - interval '5 minutes'
    AND bucket_key = p_bucket_key;

  INSERT INTO public.rate_limits (bucket_key, window_start, request_count, expires_at)
  VALUES (p_bucket_key, v_window_start, 1, v_expires_at)
  ON CONFLICT (bucket_key, window_start)
  DO UPDATE SET request_count = public.rate_limits.request_count + 1
  RETURNING public.rate_limits.request_count INTO v_count;

  v_retry := GREATEST(1, ceil(extract(epoch FROM (v_expires_at - v_now)))::integer);

  RETURN QUERY SELECT (v_count <= p_max_requests), v_count, v_retry;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_put_like(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rpc_delete_like(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rpc_moderate_wish(uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rpc_resolve_wish_reports(uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rpc_check_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.rpc_put_like(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rpc_delete_like(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rpc_moderate_wish(uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rpc_resolve_wish_reports(uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rpc_check_rate_limit(text, integer, integer) TO service_role;
