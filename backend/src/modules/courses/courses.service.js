import { BusinessError } from '../../common/errors.js';
import { withTransaction } from '../../db/pool.js';
import { assertNoConflictForCourse } from '../classes/classes.service.js';
import * as repo from './courses.repository.js';

export const toCourseDto = (c) => ({
  id: c.id, programId: c.program_id, levelId: c.level_id, code: c.code, name: c.name,
  tuitionFee: Number(c.tuition_fee), totalSessions: c.total_sessions, sessionMinutes: c.session_minutes,
  description: c.description, isActive: c.is_active,
});

const fromRow = (c) => ({
  programId: c.program_id, levelId: c.level_id, code: c.code, name: c.name, tuitionFee: Number(c.tuition_fee),
  totalSessions: c.total_sessions, sessionMinutes: c.session_minutes, description: c.description, isActive: c.is_active,
});

/** Chương trình và trình độ phải tồn tại và cùng ngôn ngữ. Kiểm tra trên giá trị đã gộp. Trả về id ngôn ngữ. */
async function assertSameLanguage({ programId, levelId }, client) {
  const programLang = await repo.shareLockProgramLanguage(programId, client);
  if (programLang === null) throw new BusinessError('VALIDATION_ERROR', 'Chương trình không tồn tại', { fields: ['programId'] });
  const levelLang = await repo.shareLockLevelLanguage(levelId, client);
  if (levelLang === null) throw new BusinessError('VALIDATION_ERROR', 'Trình độ không tồn tại', { fields: ['levelId'] });
  if (programLang !== levelLang) {
    throw new BusinessError('VALIDATION_ERROR', 'Chương trình và trình độ phải cùng ngôn ngữ', { fields: ['programId', 'levelId'] });
  }
  return programLang;
}

/** API-10 */
export async function list({ page, limit, ...filters }) {
  const { rows, total } = await repo.list({ ...filters, limit, offset: (page - 1) * limit });
  return { items: rows.map(toCourseDto), meta: { page, limit, total } };
}

/** API-11 */
export async function get(id) {
  const c = await repo.findById(id);
  if (!c) throw new BusinessError('NOT_FOUND', 'Không tìm thấy khóa học');
  return toCourseDto(c);
}

/** API-12 */
export const create = (body) =>
  withTransaction(async (client) => {
    const data = { description: null, isActive: true, ...body };
    await assertSameLanguage(data, client);
    return toCourseDto(await repo.insert(data, client));
  });

/** API-13: không gửi thì giữ nguyên; ẩn/hiện khóa bằng isActive, không có API xóa. */
export const update = (id, patch) =>
  withTransaction(async (client) => {
    const cur = await repo.lockById(id, client);
    if (!cur) throw new BusinessError('NOT_FOUND', 'Không tìm thấy khóa học');
    const merged = fromRow(cur);
    for (const [k, v] of Object.entries(patch)) if (v !== undefined) merged[k] = v;
    const language = await assertSameLanguage(merged, client);
    if (merged.programId !== cur.program_id
      && language !== (await repo.shareLockProgramLanguage(cur.program_id, client))
      && (await repo.hasClasses(id, client))) {
      throw new BusinessError('IN_USE', 'Khóa học đã có lớp, không thể đổi sang ngôn ngữ khác', { fields: ['programId', 'levelId'] });
    }
    const updated = await repo.update(id, merged, client);
    if (merged.totalSessions !== cur.total_sessions) await assertNoConflictForCourse(id, merged.totalSessions, client);
    return toCourseDto(updated);
  });
