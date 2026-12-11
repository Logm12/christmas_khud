-- Rollback Migration 005 (Drops only newly added challenge tables; preserves all legacy tables)
DROP TABLE IF EXISTS public.challenge_review_events;
DROP TABLE IF EXISTS public.challenge_evidence_files;
DROP TABLE IF EXISTS public.challenge_submissions;
DROP TABLE IF EXISTS public.challenge_completions;
DROP TABLE IF EXISTS public.challenge_drafts;
