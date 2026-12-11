# PRODUCTION_MIGRATION_GUIDE — Winter Lights 2026 Challenge

> **Security Notice**: Never share `SUPABASE_SERVICE_ROLE_KEY`, database passwords, or `.env*` secrets in chat. Run all steps directly in your Supabase Dashboard and Vercel Dashboard.

## 1. Pre-Flight Verification (Avoid Wrong Project / Schema Mismatch)
1. In **Vercel Dashboard -> Project (`christmas-khud`) -> Settings -> Environment Variables**, inspect `SUPABASE_URL` (Production). Note the `<project-ref>` in `https://<project-ref>.supabase.co`.
2. Open **Supabase Dashboard** and select the exact project matching `<project-ref>`.
3. Verify prior migrations (`001`–`004`) exist:
   - Open **SQL Editor** and run:
     ```sql
     SELECT to_regclass('public.wishes') AS wishes_tbl,
            to_regprocedure('public.set_updated_at()') AS updated_at_fn;
     ```
   - Both must be non-null (`005_challenge_and_evidence.sql` depends on `public.set_updated_at()` from `001_init_schema.sql`).
4. Take a manual database snapshot/backup in Supabase (**Database -> Backups**) before running DDL.

## 2. Apply Migration `005_challenge_and_evidence.sql`
1. Open **Supabase -> SQL Editor -> New Query**.
2. Copy and execute the full contents of `db/migrations/005_challenge_and_evidence.sql`.
   - Creates: `challenge_drafts`, `challenge_completions`, `challenge_submissions`, `challenge_evidence_files`, `challenge_review_events`.
   - Enables fail-closed RLS on all 5 tables (`service_role` only; no `anon` or `authenticated` policies).
   - Creates `idx_challenge_submissions_one_approved` unique partial index and `idx_challenge_evidence_active_slot`.
3. Reload PostgREST schema cache immediately so `PGRST205` clears:
   ```sql
   NOTIFY pgrst, 'reload schema';
   ```
4. Verify tables exist:
   ```sql
   SELECT table_name
   FROM information_schema.tables
   WHERE table_schema = 'public'
     AND table_name LIKE 'challenge_%'
   ORDER BY table_name;
   ```
   Expected: 5 tables (`challenge_completions`, `challenge_drafts`, `challenge_evidence_files`, `challenge_review_events`, `challenge_submissions`).

## 3. Create Private Storage Bucket (`challenge-evidence`)
1. Open **Supabase -> Storage -> New bucket**.
2. Name: `challenge-evidence`.
3. **Public bucket**: **OFF** (`false`) — **MUST remain private**.
4. File size limit: `2097152` bytes (2 MiB) or higher (server enforces `2 MiB` stored limit).
5. Allowed MIME types: `image/jpeg, image/png, image/webp`.
6. Do **not** add any `anon` SELECT/INSERT storage policies; the backend accesses the bucket exclusively via `SUPABASE_SERVICE_ROLE_KEY` and streams authorized files through `/api/challenge/evidence/[fileId]`.

## 4. Release Gate & Environment Variables (Vercel)
Check Production Environment Variables in Vercel:
- `CHALLENGE_ENABLED`: Set to `"false"` until migration `005` + private bucket + BTC retention approval are complete; then set `"true"`.
- `CHALLENGE_M03_AVAILABLE`: `"true"` (or `"false"` to disable M03 and route all students to M04).
- `CHALLENGE_RETENTION_DAYS`: `"90"` (or BTC-approved retention period).
- `CHALLENGE_RETENTION_APPROVED`: Currently `false` in production `/api/config`. Set `"true"` only after BTC/owner approves student data retention & privacy policy.
- `CHALLENGE_CLOSE_AT`: Optional ISO timestamp with `+07:00` offset (e.g. `2026-12-24T23:59:59+07:00`).

## 5. Deploy & Post-Deploy Smoke Check
1. Deploy the `integration` branch (containing TIP-WL-011 & TIP-WL-012 fixes) to Vercel Production.
2. Verify read-only health:
   - `GET https://christmas-khud.vercel.app/api/config` -> `200` with expected `challenge` flags.
   - `GET https://christmas-khud.vercel.app/api/challenge/draft` -> `200` returning draft JSON (no `503`).
   - Open `/challenge` and `/challenge/submit` in a browser -> renders missions and 3 upload slots without error alert.

## 6. Rollback Plan
If Challenge must be rolled back:
1. Set `CHALLENGE_ENABLED=false` in Vercel and redeploy (immediately closes Challenge & submit endpoints with `403` while preserving data).
2. Only if full table removal is required (and no production submissions need to be kept), run `db/migrations/005_challenge_and_evidence.rollback.sql` in Supabase SQL Editor. This drops only `challenge_*` tables and preserves `wishes`, `wish_likes`, `wish_reports`, etc.
