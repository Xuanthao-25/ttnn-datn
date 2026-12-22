import { randomInt } from 'node:crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/** Sinh mã phiếu GC-yymmdd-XXXX theo giờ Việt Nam (khớp CHECK của bảng registrations). */
export function newRegistrationCode(now = new Date()) {
  const vn = new Date(now.getTime() + 7 * 3600 * 1000); // UTC+7
  const yymmdd = vn.toISOString().slice(2, 10).replaceAll('-', '');
  let suffix = '';
  for (let i = 0; i < 4; i += 1) suffix += ALPHABET[randomInt(ALPHABET.length)];
  return `GC-${yymmdd}-${suffix}`;
}
