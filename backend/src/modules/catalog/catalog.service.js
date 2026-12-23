import { BusinessError } from '../../common/errors.js';
import { withTransaction } from '../../db/pool.js';
import * as repo from './catalog.repository.js';

export const toLanguageDto = (r) => ({ id: r.id, code: r.code, name: r.name });
export const toProgramDto = (r) => ({ id: r.id, languageId: r.language_id, name: r.name, type: r.type });
export const toLevelDto = (r) => ({ id: r.id, languageId: r.language_id, code: r.code, name: r.name, rankOrder: r.rank_order });

const notFound = (what) => new BusinessError('NOT_FOUND', `Không tìm thấy ${what}`);

/** PATCH: trường không gửi thì giữ nguyên giá trị cũ. */
const merge = (current, patch) => {
  const out = { ...current };
  for (const [k, v] of Object.entries(patch)) if (v !== undefined) out[k] = v;
  return out;
};

// ---------- API-07 ----------
export const listLanguages = async () => (await repo.listLanguages()).map(toLanguageDto);
export const listPrograms = async (languageId) => (await repo.listPrograms(languageId)).map(toProgramDto);
export const listLevels = async (languageId) => (await repo.listLevels(languageId)).map(toLevelDto);

// ---------- API-08 ----------
export const createLanguage = async (body) => toLanguageDto(await repo.insertLanguage(body));
export const createProgram = async (body) => toProgramDto(await repo.insertProgram(body));
export const createLevel = async (body) => toLevelDto(await repo.insertLevel(body));

// ---------- API-09 ----------
export const updateLanguage = (id, patch) =>
  withTransaction(async (client) => {
    const cur = await repo.lockLanguage(id, client);
    if (!cur) throw notFound('ngôn ngữ');
    const m = merge(toLanguageDto(cur), patch);
    return toLanguageDto(await repo.updateLanguage(id, m, client));
  });

export const updateProgram = (id, patch) =>
  withTransaction(async (client) => {
    const cur = await repo.lockProgram(id, client);
    if (!cur) throw notFound('chương trình');
    const m = merge(toProgramDto(cur), patch);
    if (m.languageId !== cur.language_id && (await repo.countCoursesOfProgram(id, client)) > 0) {
      throw new BusinessError('IN_USE', 'Chương trình đang được khóa học sử dụng, không thể đổi ngôn ngữ', { fields: ['languageId'] });
    }
    return toProgramDto(await repo.updateProgram(id, m, client));
  });

export const updateLevel = (id, patch) =>
  withTransaction(async (client) => {
    const cur = await repo.lockLevel(id, client);
    if (!cur) throw notFound('trình độ');
    const m = merge(toLevelDto(cur), patch);
    if (m.languageId !== cur.language_id && (await repo.countCoursesOfLevel(id, client)) > 0) {
      throw new BusinessError('IN_USE', 'Trình độ đang được khóa học sử dụng, không thể đổi ngôn ngữ', { fields: ['languageId'] });
    }
    return toLevelDto(await repo.updateLevel(id, m, client));
  });
