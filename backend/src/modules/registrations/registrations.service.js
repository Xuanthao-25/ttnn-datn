import { env } from '../../config/env.js';
import { createAttemptLimiter } from '../../common/attemptLimiter.js';
import { BusinessError } from '../../common/errors.js';
import { normalizePhone, maskPhone } from '../../common/phone.js';
import { newRegistrationCode } from '../../common/registrationCode.js';
import { withTransaction } from '../../db/pool.js';
import { toRegistrationDto } from '../students/students.service.js';
import * as repo from './registrations.repository.js';

// BR-07: đếm lần sai của API-32 trong bộ nhớ, theo IP
export const lookupLimiter = createAttemptLimiter({
  maxAttempts: env.lookupMaxAttempts,
  windowMs: env.lookupWindowMinutes * 60 * 1000,
});

const REASON_MESSAGES = {
  CLASS_NOT_OPEN: 'Lớp chưa mở đăng ký hoặc khóa học đang bị ẩn',
  CLASS_FULL: 'Lớp đã đủ sĩ số',
  DUPLICATE_REGISTRATION: 'Học viên đã có phiếu đăng ký còn hiệu lực ở lớp này',
};

/**
 * Kiểm tra 4 điều kiện theo thứ tự (BR-04): lớp OPEN và khóa kích hoạt, còn chỗ, không trùng.
 * Bước "lớp tồn tại" do nơi gọi làm. Trả { ok: true, availableSeats } hoặc { ok: false, reasonCode, ... }.
 */
async function checkConditions(cls, { phone }, client) {
  if (cls.status !== 'OPEN' || !cls.course_active) return { ok: false, reasonCode: 'CLASS_NOT_OPEN' };
  const availableSeats = await repo.availableSeats(cls.id, client);
  if (availableSeats <= 0) return { ok: false, reasonCode: 'CLASS_FULL', availableSeats: 0 };
  if (phone) {
    const studentId = await repo.findStudentIdByPhone(phone, client);
    if (studentId !== null && (await repo.hasActiveRegistration(studentId, cls.id, client))) {
      return { ok: false, reasonCode: 'DUPLICATE_REGISTRATION' };
    }
  }
  return { ok: true, availableSeats };
}

/**
 * API-31: chỉ đọc. Khách (không đăng nhập) bị bỏ qua studentPhone để không lộ SĐT đã đăng ký (BR-10).
 * Ba điều kiện sau trả HTTP 200 với eligible: false.
 */
export async function checkEligibility({ classId, studentPhone }, actor) {
  const cls = await repo.findClass(classId);
  if (!cls) throw new BusinessError('CLASS_NOT_FOUND', 'Không tìm thấy lớp học');

  let phone = null;
  if (actor && studentPhone !== undefined && studentPhone !== null && studentPhone !== '') {
    phone = normalizePhone(studentPhone);
    if (!phone) throw new BusinessError('VALIDATION_ERROR', 'Số điện thoại không đúng định dạng', { fields: ['studentPhone'] });
  }

  const r = await checkConditions(cls, { phone });
  if (r.ok) return { eligible: true, availableSeats: r.availableSeats, holdHours: await repo.holdHours() };
  const out = { eligible: false, reasonCode: r.reasonCode };
  if (r.reasonCode === 'CLASS_FULL') {
    out.availableSeats = 0;
    out.alternatives = (await repo.alternatives(cls.course_id, cls.id))
      .map((a) => ({ id: a.id, code: a.code, availableSeats: a.available_seats }));
  }
  return out;
}

/**
 * API-35: trong một giao dịch, khóa dòng lớp, chạy lại đủ điều kiện, tìm hoặc tạo học viên theo SĐT,
 * rồi tạo phiếu HOLD nguồn STAFF. Vi phạm ở bước này trả 409.
 */
export function createByStaff({ classId, student }) {
  const phone = normalizePhone(student.phone);
  if (!phone) {
    throw new BusinessError('INVALID_STUDENT_INFO', 'Số điện thoại không đúng định dạng (0xxxxxxxxx hoặc +84xxxxxxxxx)', { fields: ['student.phone'] });
  }
  return withTransaction(async (client) => {
    const cls = await repo.lockClass(classId, client);
    if (!cls) throw new BusinessError('CLASS_NOT_FOUND', 'Không tìm thấy lớp học');

    const r = await checkConditions(cls, { phone }, client);
    if (!r.ok) throw new BusinessError(r.reasonCode, REASON_MESSAGES[r.reasonCode]);

    // Nếu SĐT đã có hồ sơ thì không ghi đè; thông tin vừa xác nhận lưu ở contact_full_name, contact_email
    const studentId = await repo.findOrCreateStudent({ phone, fullName: student.fullName, email: student.email }, client);
    const hours = await repo.holdHours(client);

    let id = null;
    for (let attempt = 0; attempt < 10 && id === null; attempt += 1) {
      id = await repo.insertHold({
        code: newRegistrationCode(), studentId, classId, fullName: student.fullName, email: student.email, hours,
      }, client);
    }
    if (id === null) throw new Error('Không sinh được mã phiếu không trùng');
    return toRegistrationDto(await repo.findRegistration(id, client));
  });
}

/** API-33 */
export async function list({ page, limit, status, classId, source }) {
  const { rows, total } = await repo.list({ status, classId, source, limit, offset: (page - 1) * limit });
  return { items: rows.map(toRegistrationDto), meta: { page, limit, total } };
}

/** API-34 */
export async function get(id) {
  const r = await repo.findRegistration(id);
  if (!r) throw new BusinessError('NOT_FOUND', 'Không tìm thấy phiếu đăng ký');
  return toRegistrationDto(r);
}

/** API-36: chỉ HOLD còn hạn thành CONFIRMED. Phiếu đã quá hạn (kể cả đã được job đổi sang EXPIRED) trả REGISTRATION_EXPIRED. */
export const confirm = (id, accountId, note) =>
  withTransaction(async (client) => {
    const cur = await repo.lockRegistration(id, client);
    if (!cur) throw new BusinessError('NOT_FOUND', 'Không tìm thấy phiếu đăng ký');
    if (cur.status === 'EXPIRED' || (cur.status === 'HOLD' && cur.overdue)) {
      throw new BusinessError('REGISTRATION_EXPIRED', 'Phiếu giữ chỗ đã hết hạn');
    }
    if (cur.status !== 'HOLD') {
      throw new BusinessError('INVALID_STATUS_TRANSITION', `Không thể xác nhận phiếu đang ở trạng thái ${cur.status}`);
    }
    await repo.markConfirmed(id, accountId, note ?? null, client);
    return toRegistrationDto(await repo.findRegistration(id, client));
  });

/** API-37: chỉ HOLD thành CANCELLED, bắt buộc có lý do (kiểm tra ở routes). */
export const cancel = (id, accountId, reason) =>
  withTransaction(async (client) => {
    const cur = await repo.lockRegistration(id, client);
    if (!cur) throw new BusinessError('NOT_FOUND', 'Không tìm thấy phiếu đăng ký');
    if (cur.status !== 'HOLD') {
      throw new BusinessError('INVALID_STATUS_TRANSITION', `Không thể hủy phiếu đang ở trạng thái ${cur.status}`);
    }
    await repo.markCancelled(id, accountId, reason, client);
    return toRegistrationDto(await repo.findRegistration(id, client));
  });

/**
 * API-32: sai mã hoặc sai SĐT đều trả cùng một lỗi AUTH_FAILED. Sai đủ số lần trong cửa sổ thì
 * các yêu cầu sau (kể cả đúng) bị chặn bằng TOO_MANY_ATTEMPTS. SĐT được che bằng maskPhone.
 */
export async function lookup({ code, phone }, clientKey) {
  if (lookupLimiter.isBlocked(clientKey)) {
    throw new BusinessError('TOO_MANY_ATTEMPTS', 'Bạn đã thử sai quá nhiều lần, vui lòng thử lại sau');
  }
  const normalized = normalizePhone(phone);
  const found = await repo.findForLookup(code);
  if (!found || !normalized || found.phone !== normalized) {
    lookupLimiter.recordFailure(clientKey);
    throw new BusinessError('AUTH_FAILED', 'Mã phiếu hoặc số điện thoại không đúng');
  }
  return { code: found.code, status: found.status, className: found.class_code, expiresAt: found.expires_at, maskedPhone: maskPhone(found.phone) };
}
