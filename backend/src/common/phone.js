const PATTERN = /^(0|\+84)(\d{9})$/;

/** Chuẩn hóa SĐT về 0xxxxxxxxx (BR-05). "+84 912.345-678" -> "0912345678"; sai định dạng -> null */
export function normalizePhone(raw) {
  if (typeof raw !== 'string') return null;
  const m = raw.replace(/[\s.-]/g, '').match(PATTERN);
  return m ? `0${m[2]}` : null;
}

/** Che một phần SĐT khi hiển thị lại (NFR-03): 0912345678 -> 0912***678 */
export const maskPhone = (phone) => (phone && phone.length >= 7 ? `${phone.slice(0, 4)}***${phone.slice(-3)}` : '***');
