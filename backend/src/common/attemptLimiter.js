/**
 * Bộ đếm lần sai trong cửa sổ trượt, lưu trong bộ nhớ tiến trình (BR-07).
 * Mất khi khởi động lại và không dùng chung giữa nhiều tiến trình. Đã chốt dùng cách này, khóa theo IP.
 */
export function createAttemptLimiter({ maxAttempts, windowMs, now = () => Date.now() }) {
  const failures = new Map(); // key -> mảng mốc thời gian của các lần sai còn trong cửa sổ
  const MAX_KEYS = 10000;

  const recent = (key) => {
    const list = (failures.get(key) ?? []).filter((t) => now() - t < windowMs);
    if (list.length) failures.set(key, list);
    else failures.delete(key);
    return list;
  };

  return {
    /** Đã sai đủ số lần cho phép trong cửa sổ thì bị chặn. */
    isBlocked: (key) => recent(key).length >= maxAttempts,
    recordFailure(key) {
      if (failures.size >= MAX_KEYS) for (const k of failures.keys()) recent(k); // dọn khóa đã hết hạn
      if (failures.size >= MAX_KEYS) failures.delete(failures.keys().next().value); // vẫn đầy thì bỏ khóa cũ nhất
      failures.set(key, [...recent(key), now()]);
    },
    reset: () => failures.clear(),
  };
}
