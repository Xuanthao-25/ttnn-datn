import jwt from 'jsonwebtoken';
import { timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { BusinessError } from '../common/errors.js';

export const signAccessToken = (account) =>
  jwt.sign({ sub: String(account.id), role: account.role }, env.jwtSecret, { expiresIn: `${env.jwtExpiresHours}h` });

/** Bắt buộc đăng nhập (NV hoặc QTV). Gắn req.user = { id, role }. */
export function requireStaff(req, res, next) {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new BusinessError('UNAUTHORIZED', 'Chưa đăng nhập');
  try {
    const p = jwt.verify(token, env.jwtSecret);
    req.user = { id: Number(p.sub), role: p.role };
  } catch {
    throw new BusinessError('UNAUTHORIZED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn');
  }
  next();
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
