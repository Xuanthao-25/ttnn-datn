import bcrypt from 'bcryptjs';
import { env } from '../../config/env.js';
import { BusinessError } from '../../common/errors.js';
import { signAccessToken } from '../../middlewares/auth.js';
import * as repo from './auth.repository.js';

export const toAccountDto = (a) => ({
  id: a.id, email: a.email, fullName: a.full_name, role: a.role, isActive: a.is_active, createdAt: a.created_at,
});

/** API-01: sai email, sai mật khẩu, hay tài khoản bị khóa đều trả cùng một thông báo. */
export async function login(email, password) {
  const account = await repo.findByEmail(email);
  const ok = account && account.is_active && (await bcrypt.compare(password, account.password_hash));
  if (!ok) throw new BusinessError('UNAUTHORIZED', 'Email hoặc mật khẩu không đúng');
  return { accessToken: signAccessToken(account), expiresIn: env.jwtExpiresHours * 3600, account: toAccountDto(account) };
}

/** API-02 */
export async function me(userId) {
  const account = await repo.findById(userId);
  if (!account || !account.is_active) throw new BusinessError('UNAUTHORIZED', 'Tài khoản không còn hoạt động');
  return toAccountDto(account);
}

/** API-03 */
export async function changePassword(userId, currentPassword, newPassword) {
  const account = await repo.findById(userId);
  if (!account || !(await bcrypt.compare(currentPassword, account.password_hash))) {
    throw new BusinessError('VALIDATION_ERROR', 'Mật khẩu hiện tại không đúng', { fields: ['currentPassword'] });
  }
  await repo.updatePasswordHash(userId, await bcrypt.hash(newPassword, 10));
}
