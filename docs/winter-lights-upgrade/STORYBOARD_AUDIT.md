# STORYBOARD_AUDIT — Warm Winter 2026 (TIP-WL-003 / WL-009)

## 1. Before vs After Comparison

| Dimension | Baseline (`/warm-winter` before) | Upgraded Storyboard 2.0 (`/warm-winter` after) |
|---|---|---|
| **Scenes** | 4 short generic cards (01–04) | 6 coherent ordered scenes (`#scene-1` through `#scene-6`) with `WarmWinterSceneNav` jump links & reading progress |
| **Visibility / Motion** | Scene 04 hidden below fold (`<Reveal>` `opacity: 0` before scroll) | All 6 scenes immediately readable without scroll-blocking or forced timers |
| **M02 Integration** | None | Scene 5 embeds M02 reflection prompt (`10–300` chars) with server-confirmed receipt (`M02-...`), independent of donations |
| **Donation QR** | Disabled placeholder box | Cropped official QR square (`/assets/campaign/warm-winter-qr.png`), coded BIDV `2601686383` text, Copy Account, Copy Memo, Save QR + long-press fallback, official contacts, voluntary notice; env-gated (`DONATION_ENABLED`) |
| **Challenge Path** | None | Direct CTA in Scene 5 & Scene 6 ("Bỏ qua & tiếp tục thử thách") to `/challenge` |

## 2. Asset Provenance & Honesty Check
- **Official QR Image**: Cropped from owner-supplied VNU-IS Youth Union fundraising poster (`512x512` PNG, `/assets/campaign/warm-winter-qr.png`).
- **Bank Details (coded in UI/config)**: Unit `Đoàn Thanh niên Trường Quốc tế — ĐHQGHN`, Bank `BIDV`, Account `2601686383`, Holder `DOAN THANH NIEN TRUONG QUOC TE DHQGHN`, Memo `UHMDA2026 - Họ và tên - Mã sinh viên (nếu có) - Chi đoàn (nếu có)`, Links `https://youth.isvnu.vn`, `dtn.bantn@vnuis.edu.vn`, `https://fb.com/Youth.vnuis`.
- **Unconfirmed 2026 Details**: Scene 3 (beneficiary/location/schedule) and Scene 4 (budget allocation) explicitly display BTC pending-confirmation notices rather than inventing figures or fake documentary photos.

## 3. Evidence
- Before: `docs/winter-lights-upgrade/evidence/baseline/warm-winter-mobile-light.png`, `warm-winter-desktop-light.png`
- After: `docs/winter-lights-upgrade/evidence/after/warm-winter-mobile-light.png`, `warm-winter-mobile-dark.png`
