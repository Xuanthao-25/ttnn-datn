// Scheduled Worker: HOLD quá hạn -> EXPIRED (FR-11, BR-06).
// Số chỗ luôn tính theo HOLD còn hạn (BR-09), nên job chạy chậm vài phút cũng không làm sai số chỗ.
import cron from 'node-cron';
import { query } from '../db/pool.js';
import { env } from '../config/env.js';

export async function expireHolds() {
  const { rowCount } = await query(
    "UPDATE registrations SET status = 'EXPIRED' WHERE status = 'HOLD' AND expires_at <= now()",
  );
  if (rowCount) console.log(`[expireHolds] Đã chuyển ${rowCount} phiếu sang EXPIRED`);
  return rowCount;
}

export function startExpireHoldsJob() {
  return cron.schedule(env.expireHoldsCron, () => expireHolds().catch((e) => console.error('[expireHolds]', e)),
    { timezone: 'Asia/Ho_Chi_Minh', noOverlap: true });
}
