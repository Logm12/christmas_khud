# DATA_AND_PRIVACY — Winter Lights 2026 Upgrade (TIP-WL-002)

## 1. Data Minimization
- **Collected fields**: `full_name` (2–80 chars), `mssv` (4–24 chars, stored as text preserving leading zeros), `class_name` (2–40 chars), `consent_accepted` (`true`), `m02_answer` (10–300 chars), optional `m04_reason` (10–300 chars), and 3 proof screenshots (`JPEG`/`PNG`/`WebP`, max 2 MiB stored, <= 16 MP).
- **Explicitly excluded**: student ID card photos, phone numbers, home addresses, bank transaction screenshots, or extra emails.
- **Anonymous wish separation**: `challenge_submissions` never links publicly to `wishes.sender_real_name` or `wishes.recipient_real_name`. Only opaque `action_ref` IDs are stored for internal audit.

## 2. Ownership & Recovery
- Server issues an HMAC-signed `HttpOnly` cookie (`wl_challenge_owner`, `SameSite=Lax`, `Secure` in production) binding drafts, completions, and uploaded files to the owner token hash (`SHA-256`).
- On first `SUBMITTED` creation, server generates a one-time high-entropy `recovery_secret` (returned once to the owner, stored only as `SHA-256` hash).
- `receipt_code` (e.g., `WL26-XXXX-XXXX`) is a display reference, never an authorization credential. MSSV or receipt code alone cannot read or mutate another student's case.

## 3. Private Evidence Storage
- Files are stored in a private bucket (`challenge-evidence` in Supabase Storage) or `.wl-private-evidence/` outside `public/` in local staging — never publicly listed or served without authorization.
- Server generates random object keys (`ev_<uuid>.<ext>`); MSSV and student names never appear in filenames, object keys, URLs, or error logs.
- Every uploaded image is verified by magic bytes (`JPEG`/`PNG`/`WebP`), parsed dimensions (<= 16 MP), and size (<= 2 MiB). SVG, HTML, executables, and unsupported formats (including un-decoded HEIC) are rejected.

## 4. Identity Assurance & Grading Honesty
- `identity_verification` distinguishes `self_reported` from `verified_by_btc`.
- Screenshots alone do not prove student identity; BTC reviewers must verify against the official roster (`identity_verified = true`) before `APPROVE`.
- The website does not grant academic points; final point recognition is decided by VNU-IS academic authorities.

## 5. Retention & Cleanup Gate
- Default: `CHALLENGE_RETENTION_APPROVED=false`, `CHALLENGE_RETENTION_DAYS=90`.
- Automated destructive deletion of submitted evidence is disabled until BTC confirms retention policy.
- `/api/admin/submissions/retention` defaults to non-destructive `dry_run=true` reporting.
