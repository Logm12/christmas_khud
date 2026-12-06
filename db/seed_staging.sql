-- ============================================================================
-- STAGING / LOCAL TEST SEED ONLY — NEVER RUN ON PRODUCTION!
-- ============================================================================

INSERT INTO public.wishes (
  title,
  message,
  sender_nickname,
  sender_real_name,
  recipient_nickname,
  recipient_real_name,
  recipient_email,
  sender_consent_reveal,
  recipient_consent_status,
  status,
  idempotency_key,
  idempotency_request_hash,
  published_at
)
VALUES
  (
    'Gửi Mây Mùa Đông',
    'Chúc cậu giữ vững phong độ trong tuần ôn thi và luôn mỉm cười dưới ánh đèn Giáng sinh.',
    'Nắng Sớm',
    'Nguyễn Minh Khôi',
    'Mây Mùa Đông',
    'Trần Thảo Vy',
    'thaovy.fictional@example.test',
    true,
    'verified',
    'approved',
    'seed-staging-wish-0001',
    repeat('a', 64),
    now() - interval '2 hours'
  ),
  (
    'Cảm ơn vì một học kỳ rực rỡ',
    'Cảm ơn cậu vì những buổi tối ở lại chuẩn bị sự kiện cùng cả nhóm suốt tháng qua.',
    'Đèn Lồng',
    'Phạm Gia Huy',
    'Sao Đêm',
    'Lê Bảo Ngọc',
    'baongoc.fictional@example.test',
    true,
    'pending',
    'approved',
    'seed-staging-wish-0002',
    repeat('b', 64),
    now() - interval '1 hour'
  ),
  (
    'Lời chúc đang chờ duyệt',
    'Chúc cậu luôn bình an và sớm hoàn thành đồ án cuối năm thật tốt.',
    'Trà Gừng',
    'Đỗ Hải Đăng',
    'Khăn Len',
    'Bùi Khánh Linh',
    NULL,
    true,
    'not_requested',
    'pending',
    'seed-staging-wish-0003',
    repeat('c', 64),
    NULL
  )
ON CONFLICT (idempotency_key) DO NOTHING;

-- After creating a Supabase Auth user in Dashboard -> Authentication -> Users:
--
-- INSERT INTO public.admin_allowlist (auth_user_id, username, email, role, is_active)
-- VALUES (
--   '00000000-0000-0000-0000-000000000000',
--   'admin01',
--   'admin01@vnuis-winterlights.local',
--   'admin',
--   true
-- );
