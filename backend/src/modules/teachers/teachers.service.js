import { BusinessError } from '../../common/errors.js';
import { withTransaction } from '../../db/pool.js';
import * as repo from './teachers.repository.js';

export const toTeacherDto = (t) => ({
  id: t.id, fullName: t.full_name, phone: t.phone, email: t.email, bio: t.bio,
  isActive: t.is_active, languageIds: t.language_ids,
});

async function assertLanguagesExist(ids, client) {
  if ((await repo.countLanguages(ids, client)) !== ids.length) {
    throw new BusinessError('VALIDATION_ERROR', 'Có ngôn ngữ không tồn tại', { fields: ['languageIds'] });
  }
}

/** API-14 */
export async function list({ page, limit, languageId }) {
  const { rows, total } = await repo.list({ languageId, limit, offset: (page - 1) * limit });
  return { items: rows.map(toTeacherDto), meta: { page, limit, total } };
}

/** API-15: lưu giáo viên và teacher_languages trong một giao dịch. */
export const create = (body) =>
  withTransaction(async (client) => {
    await assertLanguagesExist(body.languageIds, client);
    const id = await repo.insert({ phone: null, email: null, bio: null, isActive: true, ...body }, client);
    await repo.replaceLanguages(id, body.languageIds, client);
    return toTeacherDto(await repo.findById(id, client));
  });

/**
 * API-16: trường không gửi thì giữ nguyên; languageIds nếu gửi sẽ thay toàn bộ danh sách.
 * Không cho ngừng giáo viên hoặc bỏ ngôn ngữ đang dùng ở lớp chưa CLOSED (IN_USE). Khóa dòng giáo viên trước khi
 * đọc, vì phân công lớp (API-19, 20, 21) cũng khóa dòng này.
 */
export const update = (id, patch) =>
  withTransaction(async (client) => {
    if (!(await repo.lockById(id, client))) throw new BusinessError('NOT_FOUND', 'Không tìm thấy giáo viên');
    const cur = await repo.findById(id, client);
    const merged = toTeacherDto(cur);
    for (const [k, v] of Object.entries(patch)) if (v !== undefined) merged[k] = v;
    if (patch.languageIds) await assertLanguagesExist(patch.languageIds, client);

    const inUse = await repo.languagesInUse(id, client);
    if (cur.is_active && !merged.isActive && inUse.length) {
      throw new BusinessError('IN_USE', 'Giáo viên đang được phân công lớp chưa đóng, không thể ngừng hoạt động', { fields: ['isActive'] });
    }
    if (inUse.some((l) => cur.language_ids.includes(l) && !merged.languageIds.includes(l))) {
      throw new BusinessError('IN_USE', 'Ngôn ngữ đang được dùng ở lớp chưa đóng của giáo viên, không thể bỏ', { fields: ['languageIds'] });
    }

    await repo.update(id, merged, client);
    if (patch.languageIds) await repo.replaceLanguages(id, patch.languageIds, client);
    return toTeacherDto(await repo.findById(id, client));
  });
