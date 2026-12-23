import bcrypt from 'bcryptjs';
import { BusinessError } from '../../common/errors.js';
import { withTransaction } from '../../db/pool.js';
import { toAccountDto } from '../auth/auth.service.js';
import * as repo from './accounts.repository.js';

/** API-04 */
export async function list({ page, limit, role, isActive }) {
  const { rows, total } = await repo.list({ role, isActive, limit, offset: (page - 1) * limit });
  return { items: rows.map(toAccountDto), meta: { page, limit, total } };
}

/** API-05: mật khẩu băm bcrypt. Email trùng do ràng buộc UNIQUE của CSDL, errorHandler đổi thành DUPLICATE_VALUE. */
export async function create({ email, password, fullName, role }) {
  const passwordHash = await bcrypt.hash(password, 10);
  return toAccountDto(await repo.insert({ email, passwordHash, fullName, role }));
}

/** API-06: trường không gửi thì giữ nguyên. Không cho tự khóa chính mình. */
export const update = (id, patch, actorId) =>
  withTransaction(async (client) => {
    if (id === actorId && patch.isActive === false) {
      throw new BusinessError('FORBIDDEN', 'Không thể tự khóa tài khoản của chính mình', { fields: ['isActive'] });
    }
    const cur = await repo.lockById(id, client);
    if (!cur) throw new BusinessError('NOT_FOUND', 'Không tìm thấy tài khoản');
    const merged = toAccountDto(cur);
    for (const [k, v] of Object.entries(patch)) if (v !== undefined) merged[k] = v;
    return toAccountDto(await repo.update(id, merged, client));
  });
