import * as repo from './stats.repository.js';

/** API-46: luôn trả đủ 4 trạng thái; expiredRate là tỷ lệ từ 0 đến 1, bằng 0 khi chưa có phiếu. */
export async function overview(client) {
  const row = await repo.overview(client);
  return {
    registrationsByStatus: {
      HOLD: row.hold, CONFIRMED: row.confirmed, CANCELLED: row.cancelled, EXPIRED: row.expired,
    },
    fullClasses: row.full_classes,
    expiredRate: row.total ? row.expired / row.total : 0,
    handedOffConversations: row.handed_off,
  };
}
