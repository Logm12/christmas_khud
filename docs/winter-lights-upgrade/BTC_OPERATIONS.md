# BTC_OPERATIONS — Hướng dẫn vận hành cho BTC (TIP-WL-010)

## 1. Cấu hình môi trường Production / Staging
1. Chạy SQL migration bổ sung `db/migrations/005_challenge_and_evidence.sql` trên Supabase (rollback: `005_challenge_and_evidence.rollback.sql`).
2. Tạo private Storage bucket tên `challenge-evidence` trong Supabase Storage (tắt Public access, chỉ truy cập qua service-role server route `/api/challenge/evidence/[fileId]`).
3. Biến môi trường cấu hình trên Vercel:
   - `DONATION_ENABLED=true` (chỉ bật khi BTC đã xác nhận kênh quyên góp BIDV `2601686383`)
   - `DONATION_QR_IMAGE_URL=/assets/campaign/warm-winter-qr.png`
   - `DONATION_BANK_NAME=BIDV`, `DONATION_ACCOUNT_NUMBER=2601686383`
   - `DONATION_RECIPIENT_UNIT=Đoàn Thanh niên Trường Quốc tế — ĐHQGHN`
   - `DONATION_ACCOUNT_HOLDER=DOAN THANH NIEN TRUONG QUOC TE DHQGHN`
   - `DONATION_TRANSFER_NOTE=UHMDA2026 - Họ và tên - Mã sinh viên (nếu có) - Chi đoàn (nếu có)`
   - `CHALLENGE_ENABLED=true`, `CHALLENGE_M03_AVAILABLE=true`
   - `CHALLENGE_RETENTION_APPROVED=false` (mặc định; chỉ bật xóa tự động sau khi BTC chốt chính sách lưu trữ), `CHALLENGE_RETENTION_DAYS=90`
   - `REVEAL_AT_ISO=2026-12-23T17:00:00Z` (00:00 ngày 24/12/2026 giờ Việt Nam)

## 2. Quy trình xét duyệt hồ sơ minh chứng (`/admin` → tab `Hồ sơ minh chứng`)
1. Đăng nhập `/admin/login` bằng tài khoản BTC trong `admin_allowlist`.
2. Lọc theo trạng thái (`SUBMITTED`, `NEEDS_REVISION`, `APPROVED`, `REJECTED`), tìm theo MSSV / họ tên / lớp / mã biên nhận, hoặc bật **Chỉ hiện hồ sơ có cảnh báo trùng**.
3. Mở chi tiết hồ sơ để xem 3 ảnh minh chứng riêng tư, câu trả lời M02/M04 và cảnh báo trùng MSSV / trùng mã băm SHA-256 ảnh.
4. **Đối chiếu danh tính**: Ảnh chụp màn hình không tự chứng minh danh tính sinh viên. BTC cần đối chiếu MSSV và họ tên với danh sách sinh viên chính thức, sau đó tick ô xác nhận trước khi bấm **Duyệt hồ sơ (`APPROVE`)**.
5. Hệ thống chặn duyệt 2 hồ sơ `APPROVED` cho cùng 1 MSSV trong cùng chiến dịch. Nếu cần bổ sung, chọn **Yêu cầu bổ sung (`NEEDS_REVISION`)** kèm ghi chú rõ ràng.
6. **Xuất CSV**: Bấm **Xuất CSV an toàn** (mặc định chỉ xuất `APPROVED` + đã đối chiếu MSSV; giữ nguyên số `0` đầu MSSV và chống CSV formula injection). Quyết định cộng điểm rèn luyện do cơ quan học vụ thực hiện.

## 3. Kiểm tra thủ công trên thiết bị thật trước khi mở cổng (Physical Device Checklist)
- [ ] Mở `/warm-winter` trên iPhone Safari & Android Chrome: kiểm tra 6 phân cảnh, lưu ảnh QR, sao chép STK `2601686383`, sao chép nội dung CK.
- [ ] Thử chọn ảnh HEIC từ iPhone trên `/challenge/submit`: xác nhận hiển thị thông báo hướng dẫn chuyển sang JPG/PNG.
- [ ] Thử chọn 3 ảnh PNG/JPG từ thư viện ảnh điện thoại và nộp hồ sơ.
- [ ] Lưu mã khôi phục (`WLR-...`) và thử khôi phục trên trình duyệt khác.
