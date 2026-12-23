/**
 * Biểu thức SQL cho trạng thái hiển thị của phiếu (bí danh bảng registrations là r):
 * HOLD đã quá hạn thì coi là EXPIRED dù job chưa chạy (BR-09). Không ghi vào CSDL.
 */
export const REGISTRATION_STATUS_SQL =
  "CASE WHEN r.status = 'HOLD' AND r.expires_at <= now() THEN 'EXPIRED' ELSE r.status END";
