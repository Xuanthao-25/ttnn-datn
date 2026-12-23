// Test tích hợp Giai đoạn 6 (API-04..06). Cần CSDL riêng: TEST_DATABASE_URL.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

const url = process.env.TEST_DATABASE_URL;
const skip = url ? false : 'Bỏ qua: chưa đặt TEST_DATABASE_URL';
if (url) process.env.DATABASE_URL = url;
const { createApp } = skip ? {} : await import('../src/app.js');
const { pool } = skip ? {} : await import('../src/db/pool.js');
after(() => pool?.end());

const api = '/api/v1';
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const login = async (app, email, password) =>
  (await request(app).post(`${api}/auth/login`).send({ email, password })).body.accessToken;

test('API-04..06: NV bị 403, không có token bị 401', { skip }, async () => {
  const app = createApp();
  const staff = await login(app, 'staff@trungtam.local', 'Staff@123');
  for (const [m, u] of [['get', '/accounts'], ['post', '/accounts'], ['patch', '/accounts/1']]) {
    assert.equal((await request(app)[m](`${api}${u}`).set(auth(staff)).send({})).status, 403, `${m} ${u}`);
    assert.equal((await request(app)[m](`${api}${u}`).send({})).status, 401, `${m} ${u}`);
  }
});

test('API-04: danh sách không lộ password_hash, lọc và phân trang', { skip }, async () => {
  const app = createApp();
  const admin = await login(app, 'admin@trungtam.local', 'Admin@123');
  const r = await request(app).get(`${api}/accounts?role=STAFF&isActive=true&limit=1`).set(auth(admin));
  assert.equal(r.status, 200);
  assert.equal(r.body.meta.limit, 1);
  assert.ok(r.body.items.every((a) => a.role === 'STAFF' && a.isActive === true));
  assert.ok(!JSON.stringify(r.body).includes('password'));
  assert.equal((await request(app).get(`${api}/accounts?role=ROOT`).set(auth(admin))).status, 400);
  assert.equal((await request(app).get(`${api}/accounts?isActive=1`).set(auth(admin))).status, 400);
});

test('API-05/06: tạo, trùng email, mật khẩu ngắn, sửa, khóa, không tự khóa mình', { skip }, async () => {
  const app = createApp();
  const admin = await login(app, 'admin@trungtam.local', 'Admin@123');
  const email = `Moi.${Date.now()}@Test.Local`;
  let id;
  try {
    const short = await request(app).post(`${api}/accounts`).set(auth(admin)).send({ email, password: '1234567', fullName: 'A', role: 'STAFF' });
    assert.equal(short.status, 400);
    assert.deepEqual(short.body.error.fields, ['password']);
    assert.equal((await request(app).post(`${api}/accounts`).set(auth(admin)).send({ email, password: 'Matkhau@1', fullName: 'A', role: 'KHAC' })).status, 400);

    const ok = await request(app).post(`${api}/accounts`).set(auth(admin)).send({ email, password: 'Matkhau@1', fullName: 'Nhân viên mới', role: 'STAFF' });
    assert.equal(ok.status, 201);
    id = ok.body.id;
    assert.equal(ok.body.email, email);
    assert.ok(!('passwordHash' in ok.body) && !('password_hash' in ok.body) && !('password' in ok.body));
    const stored = (await pool.query('SELECT password_hash FROM accounts WHERE id = $1', [id])).rows[0].password_hash;
    assert.match(stored, /^\$2[aby]\$/); // bcrypt
    const dup = await request(app).post(`${api}/accounts`).set(auth(admin)).send({ email, password: 'Matkhau@1', fullName: 'B', role: 'STAFF' });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.error.code, 'DUPLICATE_VALUE');

    // tài khoản mới đăng nhập được
    const token = await login(app, email, 'Matkhau@1');
    assert.ok(token);

    const patched = await request(app).patch(`${api}/accounts/${id}`).set(auth(admin)).send({ fullName: 'Tên mới' });
    assert.equal(patched.status, 200);
    assert.equal(patched.body.fullName, 'Tên mới');
    assert.equal(patched.body.role, 'STAFF'); // giữ nguyên
    const locked = await request(app).patch(`${api}/accounts/${id}`).set(auth(admin)).send({ isActive: false });
    assert.equal(locked.body.isActive, false);
    assert.equal((await request(app).get(`${api}/auth/me`).set(auth(token))).status, 401); // token cũ vô hiệu ngay
    assert.equal((await request(app).post(`${api}/auth/login`).send({ email, password: 'Matkhau@1' })).status, 401);
    assert.equal((await request(app).patch(`${api}/accounts/${id}`).set(auth(admin)).send({ isActive: true, role: 'ADMIN' })).body.role, 'ADMIN');

    // không tự khóa chính mình
    const me = (await request(app).get(`${api}/auth/me`).set(auth(admin))).body;
    const self = await request(app).patch(`${api}/accounts/${me.id}`).set(auth(admin)).send({ isActive: false });
    assert.equal(self.status, 403);
    assert.equal((await pool.query('SELECT is_active FROM accounts WHERE id = $1', [me.id])).rows[0].is_active, true);
    assert.equal((await request(app).patch(`${api}/accounts/999999`).set(auth(admin)).send({})).status, 404);
    assert.equal((await request(app).patch(`${api}/accounts/abc`).set(auth(admin)).send({})).status, 400);
  } finally {
    if (id) await pool.query('DELETE FROM accounts WHERE id = $1', [id]);
  }
});
