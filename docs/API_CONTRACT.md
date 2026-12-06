# VNU-IS Winter Lights 2026 — API Contract

> **Status**: **PROPOSED** (Updated from `Winter_Lights_Development_Handoff_v1.0.docx` per confirmed Architect/Lead business requirements. Pending backend confirmation before implementation freeze.)

## 1. Confirmed Business Requirement Overrides (vs Handoff v1.0)
1. **Reveal timestamp**: `2026-12-24 00:00 ICT` (`Asia/Ho_Chi_Minh`) = `2026-12-23T17:00:00Z`. Countdown must use `server_time` returned by `GET /api/config`.
2. **Both parties' real names and nicknames are required**:
   - `sender_nickname` (required, 1–30 Unicode chars)
   - `sender_real_name` (required, 1–50 Unicode chars)
   - `recipient_nickname` (required, 1–30 Unicode chars)
   - `recipient_real_name` (required, 1–50 Unicode chars)
3. **Optional recipient email**:
   - `recipient_email` (`string | null`, optional, personal email accepted, max 254 chars).
   - **Must never be exposed in any public API response.**
4. **Consent & Reveal Privacy**:
   - `sender_consent_reveal` (`boolean`, must be `true` on submission).
   - Recipient consent is verified **independently** by backend (`recipient_consent_status`: `"not_requested" | "pending" | "verified" | "declined"`), never granted by the sender.
   - **Before reveal (`revealed: false`)**: Public responses return nicknames only; `sender_real_name` and `recipient_real_name` must be `null`.
   - **After reveal (`revealed: true`)**: Real names are included only when authorized by backend (approved wish + corresponding consent verified).
   - **Post-reveal submissions**: Wishes submitted after `reveal_at` follow the exact same moderation (`pending` -> `approved`) and independent recipient consent rules.
5. **Donation**: `donation.enabled` defaults to `false`.

---

## 2. Transport & Conventions
- **Base URL**: Same-origin `/api`
- **Caching**: `Cache-Control: no-store` on dynamic/config/wall/admin endpoints to prevent stale reveal state.
- **Idempotency**: `POST /api/wishes` and `POST /api/wishes/{id}/reports` require an `Idempotency-Key` header. Retrying with the same key and body replays the original response; reusing a key with a different body returns `409 CONFLICT`. Clients must not automatically retry non-idempotent writes.
- **Unicode Counting**: Length limits are measured in Unicode code points (`Array.from(trimmed).length` on FE; equivalent code-point count on BE) after trimming leading/trailing whitespace. Whitespace-only strings are rejected.

### Error Envelope
All error responses use:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable internal/diagnostic message",
    "field": "title"
  }
}
```
Codes:
- `400` / `422`: `VALIDATION_ERROR`, `CONTENT_BLOCKED`
- `401`: `UNAUTHENTICATED`
- `403`: `FORBIDDEN`
- `404`: `NOT_FOUND`
- `409`: `CONFLICT`
- `429`: `RATE_LIMITED`
- `500`: `INTERNAL_ERROR`

---

## 3. Public Endpoints

### `GET /api/config`
Returns server clock, reveal boundary, and donation configuration.
- **200 OK**:
```json
{
  "server_time": "2026-12-06T12:00:00.000Z",
  "reveal_at": "2026-12-23T17:00:00Z",
  "revealed": false,
  "donation": {
    "enabled": false,
    "qr_image_url": null,
    "recipient_unit": null,
    "account_holder": null,
    "transfer_note": null,
    "official_source_url": null
  }
}
```

### `POST /api/wishes`
Headers: `Idempotency-Key: <uuid>`
- **Request Body**:
```json
{
  "title": "Gửi Mây Mùa Đông",
  "message": "Chúc cậu một mùa đông ấm áp.",
  "sender_nickname": "Nắng Sớm",
  "sender_real_name": "Nguyễn Minh Khôi",
  "recipient_nickname": "Mây Mùa Đông",
  "recipient_real_name": "Trần Thảo Vy",
  "recipient_email": "thaovy@example.test",
  "sender_consent_reveal": true
}
```
- **Validation**:
  - `title`: required, 1–100 chars
  - `message`: required, 1–300 chars
  - `sender_nickname`: required, 1–30 chars
  - `sender_real_name`: required, 1–50 chars
  - `recipient_nickname`: required, 1–30 chars
  - `recipient_real_name`: required, 1–50 chars
  - `recipient_email`: optional (`null` or valid email, ≤254 chars)
  - `sender_consent_reveal`: must be `true`
- **201 Created**:
```json
{
  "id": "22222222-2222-4222-8222-000000000101",
  "status": "pending"
}
```

### `GET /api/wishes?cursor=<id>&limit=20`
Returns `approved` wishes sorted by `published_at DESC, id DESC`. `limit` defaults to `20`, max `50`.
- **200 OK (before reveal)**:
```json
{
  "items": [
    {
      "id": "11111111-1111-4111-8111-111111111101",
      "title": "Gửi Mây Mùa Đông",
      "message": "Chúc cậu một mùa đông ấm áp.",
      "sender_nickname": "Nắng Sớm",
      "recipient_nickname": "Mây Mùa Đông",
      "sender_real_name": null,
      "recipient_real_name": null,
      "like_count": 14,
      "liked": false,
      "published_at": "2026-12-05T08:30:00Z",
      "revealed": false
    }
  ],
  "next_cursor": null
}
```

### `PUT /api/wishes/{id}/like` and `DELETE /api/wishes/{id}/like`
Idempotent like/unlike for an `approved` wish.
- **200 OK**:
```json
{
  "liked": true,
  "like_count": 15
}
```

### `POST /api/wishes/{id}/reports`
Headers: `Idempotency-Key: <uuid>`
- **Request Body**:
```json
{
  "reason": "other",
  "details": "Thông tin mô tả cụ thể (bắt buộc khi chọn other, tối đa 300 ký tự)."
}
```
`reason` enum: `"attack" | "spam" | "privacy" | "inappropriate" | "other"`.
- **201 Created**:
```json
{
  "status": "received"
}
```

---

## 4. Admin Endpoints (Authenticated Session Cookie)

- `POST /api/admin/login` — Body: `{ "username": "...", "password": "..." }` -> `200 { "authenticated": true, "username": "..." }`
- `GET /api/admin/session` -> `200 { "authenticated": true, "username": "..." }` or `401 UNAUTHENTICATED`
- `POST /api/admin/logout` -> `204 No Content`
- `GET /api/admin/wishes?status=pending&cursor=...&limit=20` -> `200 { "items": AdminWishItem[], "next_cursor": string | null }` (includes `has_recipient_email` boolean instead of raw email address unless backend requires otherwise)
- `PATCH /api/admin/wishes/{id}` — Body: `{ "action": "approve" | "reject" | "hide" | "delete" }` -> `200 { "id": "...", "status": "..." }` (`409 CONFLICT` on invalid transition)
- `GET /api/admin/reports?cursor=...&limit=20` -> `200 { "items": AdminReportGroup[], "next_cursor": string | null }`
- `PATCH /api/admin/reports/{wishId}` — Body: `{ "action": "retain" | "hide" | "delete" }` -> `200 { "wish_id": "...", "status": "...", "resolved_count": 1 }`
- `POST /api/admin/wishes/{id}/resend-consent` -> `200 { "sent": boolean, "skipped"?: boolean }` (only eligible when `status === "approved"`, `has_recipient_email === true`, and `recipient_consent_status === "pending"`)

---

## 5. Independent Recipient Consent Verification (`/api/consent`)

- `GET /api/consent?token=<64-hex>` (read-only preview, rate-limited, safe against email prefetchers)
  - Returns `200`: `{ "status": "pending" | "verified" | "declined" | "expired", "wish_title": "...", "sender_nickname": "...", "recipient_nickname": "...", "reveal_at": "2026-12-23T17:00:00.000Z", "revealed": boolean }`
  - Returns `404 NOT_FOUND` if missing, malformed, or deleted. Never exposes `sender_real_name`, `recipient_real_name`, or `recipient_email`.
- `POST /api/consent` — Body: `{ "token": "<64-hex>", "decision": "verify" | "decline" }`
  - Returns `200`: `{ "status": "verified" | "declined", "reveal_at": "...", "revealed": boolean }`
  - Returns `409 CONFLICT` if expired or already used/decided, `404 NOT_FOUND` if unknown/deleted.
  - **Reveal Invariant**: Confirming (`"verified"`) only grants consent for future reveal; real names remain hidden until `REVEAL_AT_ISO` (`2026-12-24 00:00 ICT`).

