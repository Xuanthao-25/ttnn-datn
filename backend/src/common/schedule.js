// Hàm thuần xử lý lịch học: không đụng CSDL nên test được trực tiếp.
// Quy ước: weekday 2..7 = Thứ hai..Thứ bảy, 8 = Chủ nhật. Giờ dạng 'HH:mm'. Ngày dạng 'YYYY-MM-DD'.

const DAY_MS = 86400000;
const MAX_DATE = '9999-12-31';

const parseDate = (s) => new Date(`${s}T00:00:00Z`);
const formatDate = (d) => d.toISOString().slice(0, 10);

/** Đổi ngày sang weekday theo quy ước 2..8. */
export const weekdayOf = (dateStr) => {
  const d = parseDate(dateStr).getUTCDay(); // 0 = Chủ nhật
  return d === 0 ? 8 : d + 1;
};

/** Chuỗi có đúng là ngày lịch hợp lệ không (loại 2027-02-30 và năm 0000 mà PostgreSQL không nhận). */
export const isValidDate = (s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || s.startsWith('0000')) return false;
  const d = parseDate(s);
  return !Number.isNaN(d.getTime()) && formatDate(d) === s;
};

/**
 * Ngày học cuối của lớp: đếm các buổi theo lịch tuần, bắt đầu từ startDate (tính cả ngày này nếu trùng thứ),
 * mỗi dòng lịch là một buổi, cho đến khi đủ totalSessions. Tính theo chu kỳ 7 ngày nên không lặp theo số buổi.
 */
export function lastSessionDate(startDate, schedules, totalSessions) {
  if (!schedules.length || totalSessions < 1) return startDate;
  // offset (số ngày kể từ startDate) của từng buổi trong một chu kỳ 7 ngày, theo thứ tự thời gian
  const startWeekday = weekdayOf(startDate);
  const offsets = schedules
    .map((s) => (((s.weekday - startWeekday) % 7) + 7) % 7)
    .sort((a, b) => a - b);
  const perWeek = offsets.length;
  const cycles = Math.floor((totalSessions - 1) / perWeek);
  const offset = offsets[(totalSessions - 1) % perWeek];
  const last = new Date(parseDate(startDate).getTime() + (cycles * 7 + offset) * DAY_MS);
  return Number.isNaN(last.getTime()) || last.getUTCFullYear() > 9999 ? MAX_DATE : formatDate(last);
}

/** Hai khung giờ giao nhau khi start1 < end2 và start2 < end1 (tan 19:30 và học 19:30 là không trùng). */
export const timesOverlap = (a, b) => a.startTime < b.endTime && b.startTime < a.endTime;

/** Hai khoảng ngày [s1, e1] và [s2, e2] có giao nhau không. */
export const rangesOverlap = (s1, e1, s2, e2) => s1 <= e2 && s2 <= e1;

/** Có buổi nào trong cùng một lớp chồng nhau không (cùng thứ và giao giờ). */
export function hasInternalOverlap(schedules) {
  for (let i = 0; i < schedules.length; i += 1) {
    for (let j = i + 1; j < schedules.length; j += 1) {
      if (schedules[i].weekday === schedules[j].weekday && timesOverlap(schedules[i], schedules[j])) return true;
    }
  }
  return false;
}

/**
 * Hai lớp trùng lịch khi giao cả khoảng ngày lẫn (cùng thứ và giao giờ).
 * a, b: { startDate, totalSessions, schedules }
 */
export function classesConflict(a, b) {
  const endA = lastSessionDate(a.startDate, a.schedules, a.totalSessions);
  const endB = lastSessionDate(b.startDate, b.schedules, b.totalSessions);
  if (!rangesOverlap(a.startDate, endA, b.startDate, endB)) return false;
  return a.schedules.some((x) => b.schedules.some((y) => x.weekday === y.weekday && timesOverlap(x, y)));
}
