import { BusinessError } from '../../common/errors.js';
import { normalizePhone } from '../../common/phone.js';
import { withTransaction } from '../../db/pool.js';
import * as repo from './students.repository.js';

export const toStudentDto = (s) => ({
  id: s.id, fullName: s.full_name, phone: s.phone, email: s.email, declaredLevelId: s.declared_level_id,
  goal: s.goal, availabilityNote: s.availability_note, createdAt: s.created_at,
});

export const toRegistrationDto = (r) => ({
  id: r.id, code: r.code, studentId: r.student_id, classId: r.class_id, classCode: r.class_code, source: r.source,
  status: r.status, contactFullName: r.contact_full_name, contactEmail: r.contact_email, holdAt: r.hold_at,
  expiresAt: r.expires_at, confirmedAt: r.confirmed_at, confirmedBy: r.confirmed_by, cancelledAt: r.cancelled_at,
  cancelReason: r.cancel_reason, conversationId: r.conversation_id, note: r.note,
});

const invalidPhone = () =>
  new BusinessError('INVALID_STUDENT_INFO', 'Số điện thoại không đúng định dạng (0xxxxxxxxx hoặc +84xxxxxxxxx)', { fields: ['phone'] });

function requirePhone(raw) {
  const phone = normalizePhone(raw);
  if (!phone) throw invalidPhone();
  return phone;
}

/** Từ khóa dạng +84... được đổi sang 0... để so khớp với SĐT đã lưu. */
export function searchTerms(q) {
  const text = q?.trim();
  if (!text) return { nameTerm: null, phoneTerm: null };
  const compact = text.replace(/[\s.-]/g, '');
  return { nameTerm: text, phoneTerm: compact.startsWith('+84') ? `0${compact.slice(3)}` : compact };
}

/** API-23 */
export async function list({ page, limit, q }) {
  const { rows, total } = await repo.list({ ...searchTerms(q), limit, offset: (page - 1) * limit });
  return { items: rows.map(toStudentDto), meta: { page, limit, total } };
}

/** API-24 */
export async function get(id) {
  const s = await repo.findById(id);
  if (!s) throw new BusinessError('NOT_FOUND', 'Không tìm thấy học viên');
  return { ...toStudentDto(s), registrations: (await repo.listRegistrations(id)).map(toRegistrationDto) };
}

/** API-25: SĐT trùng do ràng buộc UNIQUE của CSDL, errorHandler đổi thành DUPLICATE_VALUE. */
export async function create(body) {
  const phone = requirePhone(body.phone);
  const s = await repo.insert({ email: null, declaredLevelId: null, goal: null, availabilityNote: null, ...body, phone });
  return toStudentDto(s);
}

/** API-26: trường không gửi thì giữ nguyên. */
export const update = (id, patch) =>
  withTransaction(async (client) => {
    const cur = await repo.lockById(id, client);
    if (!cur) throw new BusinessError('NOT_FOUND', 'Không tìm thấy học viên');
    const merged = toStudentDto(cur);
    for (const [k, v] of Object.entries(patch)) if (v !== undefined) merged[k] = v;
    merged.phone = patch.phone === undefined ? cur.phone : requirePhone(patch.phone);
    return toStudentDto(await repo.update(id, merged, client));
  });
