import jwt from 'jsonwebtoken';
import { timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { BusinessError } from '../common/errors.js';
import { query } from '../db/pool.js';

export const signAccessToken = (account) =>
  jwt.sign({ sub: String(account.id), role: account.role }, env.jwtSecret, { expiresIn: `${env.jwtExpiresHours}h` });

/**
 * Bắt buộc đăng nhập (NV hoặc QTV). Gắn req.user = { id, role }.
 * Mỗi yêu cầu đều đọc lại is_active và role từ CSDL: tài khoản bị khóa/xóa thì token cũ vô hiệu,
 * và quyền lấy từ CSDL chứ không tin role trong token.
 */
export async function requireStaff(req, res, next) {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new BusinessError('UNAUTHORIZED', 'Chưa đăng nhập');
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new BusinessError('UNAUTHORIZED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn');
  }
  const id = Number(payload.sub);
  const { rows } = Number.isInteger(id)
    ? await query('SELECT id, role, is_active FROM accounts WHERE id = $1', [id])
    : { rows: [] };
  const account = rows[0];
  if (!account || !account.is_active) throw new BusinessError('UNAUTHORIZED', 'Tài khoản không tồn tại hoặc đã bị khóa');
  req.user = { id: account.id, role: account.role };
  next();
}

/**
 * Đăng nhập không bắt buộc (API-31): không có Authorization thì đi tiếp như khách;
 * có gửi thì phải hợp lệ như requireStaff, sai thì 401.
 */
export function optionalStaff(req, res, next) {
  if (!req.headers.authorization) return next();
  return requireStaff(req, res, next);
}

/** Chỉ QTV. Dùng sau requireStaff. */
export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'ADMIN') throw new BusinessError('FORBIDDEN', 'Chỉ quản trị viên được thực hiện');
  next();
}

/** Nhóm /agent/*: kiểm tra X-Agent-Key và X-Conversation-Id. */
export function requireAgentKey(req, res, next) {
  const given = Buffer.from(req.headers['x-agent-key'] ?? '');
  const expected = Buffer.from(env.agentApiKey);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    throw new BusinessError('AGENT_UNAUTHORIZED', 'Khóa Agent không hợp lệ');
  }
  const conversationId = Number(req.headers['x-conversation-id']);
  if (!Number.isInteger(conversationId) || conversationId <= 0) {
    throw new BusinessError('VALIDATION_ERROR', 'Thiếu X-Conversation-Id');
  }
  req.conversationId = conversationId;
  next();
}
