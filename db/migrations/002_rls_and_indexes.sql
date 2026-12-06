-- ============================================================================
-- Migration 002: Indexes & Strict Deny-All Row Level Security (RLS)
-- ============================================================================

-- Public wall cursor pagination: approved wishes ordered by published_at DESC, id DESC
CREATE INDEX IF NOT EXISTS idx_wishes_wall_approved
  ON public.wishes (published_at DESC, id DESC)
  WHERE status = 'approved';

-- Admin moderation queue by status
CREATE INDEX IF NOT EXISTS idx_wishes_admin_status
  ON public.wishes (status, created_at DESC, id DESC);

-- Prevent duplicate open reports from the same reporter on the same wish
CREATE UNIQUE INDEX IF NOT EXISTS idx_reports_open_unique
  ON public.reports (wish_id, reporter_hash)
  WHERE status = 'open';

-- Fast lookup of open reports per wish for admin moderation
CREATE INDEX IF NOT EXISTS idx_reports_open_wish
  ON public.reports (wish_id, created_at DESC)
  WHERE status = 'open';

-- Fast batch lookup of liked wishes for a visitor
CREATE INDEX IF NOT EXISTS idx_likes_visitor
  ON public.likes (visitor_hash, wish_id);

-- Case-insensitive unique lookup for admin login (supports both username and email)
CREATE UNIQUE INDEX IF NOT EXISTS idx_admin_allowlist_lower_username
  ON public.admin_allowlist (lower(username));

CREATE UNIQUE INDEX IF NOT EXISTS idx_admin_allowlist_lower_email
  ON public.admin_allowlist (lower(email));

-- Audit log chronological queries
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
  ON public.audit_logs (created_at DESC);

-- Expired rate-limit bucket cleanup
CREATE INDEX IF NOT EXISTS idx_rate_limits_expires_at
  ON public.rate_limits (expires_at);

-- ----------------------------------------------------------------------------
-- Row Level Security: DENY ALL public / anon / authenticated direct access.
-- All reads and writes MUST go through Next.js API routes using service_role.
-- ----------------------------------------------------------------------------

ALTER TABLE public.wishes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishes FORCE ROW LEVEL SECURITY;

ALTER TABLE public.likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.likes FORCE ROW LEVEL SECURITY;

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports FORCE ROW LEVEL SECURITY;

ALTER TABLE public.admin_allowlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_allowlist FORCE ROW LEVEL SECURITY;

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs FORCE ROW LEVEL SECURITY;

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limits FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.wishes FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.likes FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.reports FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.admin_allowlist FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.audit_logs FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.rate_limits FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public.wishes TO service_role;
GRANT ALL ON TABLE public.likes TO service_role;
GRANT ALL ON TABLE public.reports TO service_role;
GRANT ALL ON TABLE public.admin_allowlist TO service_role;
GRANT ALL ON TABLE public.audit_logs TO service_role;
GRANT ALL ON TABLE public.rate_limits TO service_role;
