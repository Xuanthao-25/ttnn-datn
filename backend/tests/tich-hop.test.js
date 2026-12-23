// Test tích hợp: cần CSDL riêng đã chạy migration + dữ liệu mẫu. KHÔNG dùng CSDL dev.
// Ví dụ: TEST_DATABASE_URL=postgres://user:pass@localhost:5432/ttnn_test npm test
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

const url = process.env.TEST_DATABASE_URL;
const skip = url ? false : 'Bỏ qua: chưa đặt TEST_DATABASE_URL';
if (url) process.env.DATABASE_URL = url;

const { createApp } = skip ? {} : await import('../src/app.js');
const { pool } = skip ? {} : await import('../src/db/pool.js');
after(() => pool?.end());

const login = async (app, email, password) =>
  (await request(app).post('/api/v1/auth/login').send({ email, password })).body.accessToken;

// Dùng tài khoản tạm riêng: các file test chạy song song nên không được khóa tài khoản dùng chung.
async function tempAccount(role = 'STAFF') {
  const { default: bcrypt } = await import('bcryptjs');
  const email = `tmp-${role.toLowerCase()}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@test.local`;
  const { rows } = await pool.query(
    'INSERT INTO accounts (email, password_hash, full_name, role) VALUES ($1, $2, $3, $4) RETURNING id',
    [email, await bcrypt.hash('Tam@12345', 4), 'Tài khoản tạm', role]);
  return { id: rows[0].id, email, password: 'Tam@12345' };
}

test('token của tài khoản bị khóa trả 401; mở khóa lại thì dùng được', { skip }, async () => {
  const app = createApp();
  const acc = await tempAccount();
  try {
    const token = await login(app, acc.email, acc.password);
    assert.ok(token);
    assert.equal((await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`)).status, 200);
    await pool.query('UPDATE accounts SET is_active = FALSE WHERE id = $1', [acc.id]);
    assert.equal((await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`)).status, 401);
    await pool.query('UPDATE accounts SET is_active = TRUE WHERE id = $1', [acc.id]);
    assert.equal((await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`)).status, 200);
  } finally {
    await pool.query('DELETE FROM accounts WHERE id = $1', [acc.id]);
  }
});

test('token của tài khoản đã bị xóa trả 401', { skip }, async () => {
  const app = createApp();
  const acc = await tempAccount();
  const token = await login(app, acc.email, acc.password);
  await pool.query('DELETE FROM accounts WHERE id = $1', [acc.id]);
  assert.equal((await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`)).status, 401);
});

test('role lấy từ CSDL, không lấy từ token', { skip }, async () => {
  const app = createApp();
  const acc = await tempAccount('ADMIN');
  try {
    const token = await login(app, acc.email, acc.password); // token mang role ADMIN
    const ok = await request(app).post('/api/v1/languages').set('Authorization', `Bearer ${token}`).send({ code: `Z${Date.now() % 1e6}`, name: 'Thử role' });
    assert.equal(ok.status, 201);
    await pool.query('DELETE FROM languages WHERE id = $1', [ok.body.id]);
    await pool.query("UPDATE accounts SET role = 'STAFF' WHERE id = $1", [acc.id]); // bị hạ quyền, token cũ vẫn ghi ADMIN
    const denied = await request(app).post('/api/v1/languages').set('Authorization', `Bearer ${token}`).send({ code: 'ZZ', name: 'x' });
    assert.equal(denied.status, 403);
  } finally {
    await pool.query('DELETE FROM accounts WHERE id = $1', [acc.id]);
  }
});

test('ngày trả đúng định dạng YYYY-MM-DD (không lùi 1 ngày)', { skip }, async () => {
  await pool.query("CREATE TEMP TABLE t_ngay (d DATE)");
  await pool.query("INSERT INTO t_ngay VALUES ('2027-01-06')");
  const { rows } = await pool.query('SELECT d FROM t_ngay');
  assert.equal(rows[0].d, '2027-01-06');
});

test('dữ liệu mẫu: không giáo viên nào dạy hai lớp cùng lúc (V1_2)', { skip }, async () => {
  const { rows } = await pool.query(
    "SELECT t.email FROM classes c JOIN teachers t ON t.id = c.teacher_id WHERE c.code IN ('HSK1-T246-18','HSK2-T246-18') GROUP BY t.email HAVING count(*) > 1");
  assert.equal(rows.length, 0);
});
