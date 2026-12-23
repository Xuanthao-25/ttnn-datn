// API-01..03: đăng nhập, tài khoản hiện tại, đổi mật khẩu.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { skip, pool, call, login, one, rand } from './tro-giup.js';
import { env } from '../src/config/env.js';

after(() => pool?.end());

async function withAccount(fn, { active = true } = {}) {
  const email = `xt-${rand().toLowerCase()}@test.local`;
  const { id } = await one(
    "INSERT INTO accounts (email, password_hash, full_name, role, is_active) VALUES ($1, $2, 'Thử', 'STAFF', $3) RETURNING id",
    [email, await bcrypt.hash('MatKhau@1', 4), active]);
  try { await fn({ id, email }); } finally { await pool.query('DELETE FROM accounts WHERE id = $1', [id]); }
}

test('API-01: đăng nhập đúng trả token 8 giờ và tài khoản, không lộ mật khẩu', { skip }, async () => {
  for (const [email, password, role] of [['admin@trungtam.local', 'Admin@123', 'ADMIN'], ['staff@trungtam.local', 'Staff@123', 'STAFF']]) {
    const r = await call('post', '/auth/login', { body: { email, password } });
    assert.equal(r.status, 200);
    assert.equal(r.body.expiresIn, env.jwtExpiresHours * 3600);
    assert.equal(r.body.account.role, role);
    assert.deepEqual(Object.keys(r.body.account).sort(), ['createdAt', 'email', 'fullName', 'id', 'isActive', 'role']);
    const p = jwt.verify(r.body.accessToken, env.jwtSecret);
    assert.equal(p.exp - p.iat, r.body.expiresIn);
  }
  assert.ok(await login('ADMIN@trungtam.local', 'Admin@123')); // email không phân biệt hoa thường
});

test('API-01: sai mật khẩu, email không có, tài khoản bị khóa trả cùng một lỗi 401', { skip }, async () => {
  await withAccount(async ({ email }) => {
    const wrong = await call('post', '/auth/login', { body: { email: 'admin@trungtam.local', password: 'sai' } });
    const unknown = await call('post', '/auth/login', { body: { email: 'khong-co@test.local', password: 'Admin@123' } });
    const locked = await call('post', '/auth/login', { body: { email, password: 'MatKhau@1' } });
    for (const r of [wrong, unknown, locked]) assert.equal(r.status, 401);
    assert.deepEqual(wrong.body, unknown.body);
    assert.deepEqual(wrong.body, locked.body);
  }, { active: false });
});

test('API-01: thiếu trường, body rỗng, JSON hỏng, chuỗi SQL injection', { skip }, async () => {
  assert.deepEqual((await call('post', '/auth/login', { body: { email: 'a@b.vn' } })).body.error.fields, ['password']);
  assert.deepEqual((await call('post', '/auth/login')).body.error.fields, ['email', 'password']);
  const broken = await call('post', '/auth/login').set('Content-Type', 'application/json').send('{"email":');
  assert.equal(broken.status, 400);
  assert.equal(broken.body.error.code, 'VALIDATION_ERROR');
  assert.equal((await call('post', '/auth/login', { body: { email: 'admin@trungtam.local', password: "' OR '1'='1" } })).status, 401);
});

test('API-02: token hết hạn, sai chữ ký, sai kiểu Authorization đều trả 401', { skip }, async () => {
  const me = (header) => call('get', '/auth/me').set('Authorization', header);
  const expired = jwt.sign({ sub: '1', role: 'ADMIN' }, env.jwtSecret, { expiresIn: -10 });
  const forged = jwt.sign({ sub: '1', role: 'ADMIN' }, 'khoa-gia-mao-khoa-gia-mao-khoa-gia', { expiresIn: '1h' });
  const unsigned = jwt.sign({ sub: '1', role: 'ADMIN' }, '', { algorithm: 'none' });
  for (const h of [`Bearer ${expired}`, `Bearer ${forged}`, `Bearer ${unsigned}`, 'Bearer', 'Basic abc']) {
    assert.equal((await me(h)).status, 401, h.slice(0, 20));
  }
});

test('API-03: đổi mật khẩu', { skip }, async () => {
  await withAccount(async ({ email }) => {
    const token = await login(email, 'MatKhau@1');
    const change = (body) => call('patch', '/auth/password', { token, body });
    const wrong = await change({ currentPassword: 'sai', newPassword: 'MatKhau@2' });
    assert.equal(wrong.status, 400);
    assert.deepEqual(wrong.body.error.fields, ['currentPassword']);
    assert.deepEqual((await change({ currentPassword: 'MatKhau@1', newPassword: '1234567' })).body.error.fields, ['newPassword']);
    assert.ok(await login(email, 'MatKhau@1')); // hai lần sai không làm đổi mật khẩu
    assert.equal((await change({ currentPassword: 'MatKhau@1', newPassword: 'MatKhau@2' })).status, 204);
    assert.equal(await login(email, 'MatKhau@1'), undefined);
    assert.ok(await login(email, 'MatKhau@2'));
  });
});
