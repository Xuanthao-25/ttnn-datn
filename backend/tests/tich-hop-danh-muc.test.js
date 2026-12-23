// Test tích hợp Giai đoạn 2 (API-07..13). Cần CSDL riêng: TEST_DATABASE_URL (xem tich-hop.test.js).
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
const tokenOf = async (app, email, password) =>
  (await request(app).post(`${api}/auth/login`).send({ email, password })).body.accessToken;
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const suffix = Date.now().toString(36).slice(-5).toUpperCase();

test('API-07 công khai; languageId sai định dạng trả 400; id không có thì mảng rỗng', { skip }, async () => {
  const app = createApp();
  for (const p of ['languages', 'programs', 'levels']) {
    const r = await request(app).get(`${api}/${p}`);
    assert.equal(r.status, 200);
    assert.ok(Array.isArray(r.body));
  }
  assert.equal((await request(app).get(`${api}/programs?languageId=abc`)).status, 400);
  const none = await request(app).get(`${api}/levels?languageId=999999`);
  assert.deepEqual(none.body, []);
});

test('API-08/09: NV bị 403, QTV tạo/sửa được, trùng mã trả DUPLICATE_VALUE', { skip }, async () => {
  const app = createApp();
  const staff = await tokenOf(app, 'staff@trungtam.local', 'Staff@123');
  const admin = await tokenOf(app, 'admin@trungtam.local', 'Admin@123');
  assert.equal((await request(app).post(`${api}/languages`).set(auth(staff)).send({ code: 'T1', name: 'x' })).status, 403);
  assert.equal((await request(app).post(`${api}/languages`).send({ code: 'T1', name: 'x' })).status, 401);

  const code = `T${suffix}`;
  const created = await request(app).post(`${api}/languages`).set(auth(admin)).send({ code, name: 'Thử' });
  assert.equal(created.status, 201);
  const dup = await request(app).post(`${api}/languages`).set(auth(admin)).send({ code, name: 'Thử 2' });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.error.code, 'DUPLICATE_VALUE');
  const patched = await request(app).patch(`${api}/languages/${created.body.id}`).set(auth(admin)).send({ name: 'Đổi tên' });
  assert.deepEqual(patched.body, { id: created.body.id, code, name: 'Đổi tên' }); // code giữ nguyên
  assert.equal((await request(app).patch(`${api}/languages/abc`).set(auth(admin)).send({})).status, 400);
  assert.equal((await request(app).patch(`${api}/languages/999999`).set(auth(admin)).send({})).status, 404);
  await pool.query('DELETE FROM languages WHERE id = $1', [created.body.id]);
});

test('API-09: không đổi languageId của chương trình đang được khóa dùng (IN_USE)', { skip }, async () => {
  const app = createApp();
  const admin = await tokenOf(app, 'admin@trungtam.local', 'Admin@123');
  const { rows } = await pool.query('SELECT p.id, p.language_id FROM programs p JOIN courses c ON c.program_id = p.id LIMIT 1');
  const other = (await pool.query('SELECT id FROM languages WHERE id <> $1 LIMIT 1', [rows[0].language_id])).rows[0].id;
  const r = await request(app).patch(`${api}/programs/${rows[0].id}`).set(auth(admin)).send({ languageId: other });
  assert.equal(r.status, 409);
  assert.equal(r.body.error.code, 'IN_USE');
});

test('API-10..13: khóa học, cùng ngôn ngữ, PATCH trên giá trị gộp, ẩn/hiện', { skip }, async () => {
  const app = createApp();
  const staff = await tokenOf(app, 'staff@trungtam.local', 'Staff@123');
  const admin = await tokenOf(app, 'admin@trungtam.local', 'Admin@123');

  const list = await request(app).get(`${api}/courses?limit=2`).set(auth(staff));
  assert.equal(list.status, 200);
  assert.equal(list.body.meta.limit, 2);
  assert.equal((await request(app).get(`${api}/courses?limit=101`).set(auth(staff))).status, 400);
  assert.equal((await request(app).get(`${api}/courses?isActive=maybe`).set(auth(staff))).status, 400);
  assert.equal((await request(app).get(`${api}/courses`)).status, 401);
  assert.equal((await request(app).get(`${api}/courses/abc`).set(auth(staff))).status, 400);
  assert.equal((await request(app).get(`${api}/courses/999999`).set(auth(staff))).status, 404);

  // chọn hai ngôn ngữ khác nhau
  const { rows: [a] } = await pool.query('SELECT p.id AS program_id, p.language_id, (SELECT id FROM levels l WHERE l.language_id = p.language_id LIMIT 1) AS level_id FROM programs p LIMIT 1');
  const { rows: [b] } = await pool.query('SELECT id AS level_id FROM levels WHERE language_id <> $1 LIMIT 1', [a.language_id]);
  const body = { programId: a.program_id, levelId: a.level_id, code: `K${suffix}`, name: 'Khóa thử', tuitionFee: 1000000, totalSessions: 10, sessionMinutes: 90 };

  assert.equal((await request(app).post(`${api}/courses`).set(auth(staff)).send(body)).status, 403);
  assert.equal((await request(app).post(`${api}/courses`).set(auth(admin)).send({ ...body, levelId: b.level_id })).status, 400);
  const ok = await request(app).post(`${api}/courses`).set(auth(admin)).send(body);
  assert.equal(ok.status, 201);
  assert.equal(ok.body.isActive, true);
  assert.equal((await request(app).post(`${api}/courses`).set(auth(admin)).send(body)).body.error.code, 'DUPLICATE_VALUE');

  const id = ok.body.id;
  // PATCH chỉ gửi levelId khác ngôn ngữ: phải kiểm tra trên giá trị gộp
  assert.equal((await request(app).patch(`${api}/courses/${id}`).set(auth(admin)).send({ levelId: b.level_id })).status, 400);
  const hidden = await request(app).patch(`${api}/courses/${id}`).set(auth(admin)).send({ isActive: false });
  assert.equal(hidden.body.isActive, false);
  assert.equal(hidden.body.name, 'Khóa thử'); // giữ nguyên
  const onlyHidden = await request(app).get(`${api}/courses?isActive=false`).set(auth(staff));
  assert.ok(onlyHidden.body.items.some((c) => c.id === id));
  await pool.query('DELETE FROM courses WHERE id = $1', [id]);
});
