// Test tích hợp Giai đoạn 3 (API-14..16, 23..26). Cần CSDL riêng: TEST_DATABASE_URL.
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
const rnd = () => String(Math.floor(Math.random() * 1e8)).padStart(8, '0');

test('API-14..16: giáo viên', { skip }, async () => {
  const app = createApp();
  const staff = await tokenOf(app, 'staff@trungtam.local', 'Staff@123');
  const admin = await tokenOf(app, 'admin@trungtam.local', 'Admin@123');
  const langs = (await pool.query('SELECT id FROM languages ORDER BY id LIMIT 2')).rows.map((r) => r.id);

  const list = await request(app).get(`${api}/teachers?languageId=${langs[0]}`).set(auth(staff));
  assert.equal(list.status, 200);
  assert.ok(list.body.items.every((t) => t.languageIds.includes(langs[0])));
  assert.equal((await request(app).get(`${api}/teachers?languageId=abc`).set(auth(staff))).status, 400);
  assert.equal((await request(app).post(`${api}/teachers`).set(auth(staff)).send({ fullName: 'A', languageIds: [langs[0]] })).status, 403);

  const bad = await request(app).post(`${api}/teachers`).set(auth(admin)).send({ fullName: 'A', languageIds: [999999] });
  assert.equal(bad.status, 400);
  assert.equal((await pool.query("SELECT count(*) AS n FROM teachers WHERE full_name = 'A'")).rows[0].n, 0); // không tạo dở

  const ok = await request(app).post(`${api}/teachers`).set(auth(admin)).send({ fullName: 'GV thử', languageIds: [langs[0]] });
  assert.equal(ok.status, 201);
  assert.deepEqual(ok.body.languageIds, [langs[0]]);
  const id = ok.body.id;
  const p = await request(app).patch(`${api}/teachers/${id}`).set(auth(admin)).send({ languageIds: langs, isActive: false });
  assert.deepEqual(p.body.languageIds, langs);
  assert.equal(p.body.isActive, false);
  assert.equal(p.body.fullName, 'GV thử');
  assert.equal((await request(app).patch(`${api}/teachers/999999`).set(auth(admin)).send({})).status, 404);
  await pool.query('DELETE FROM teachers WHERE id = $1', [id]);
});

test('API-23..26: học viên', { skip }, async () => {
  const app = createApp();
  const staff = await tokenOf(app, 'staff@trungtam.local', 'Staff@123');
  const tail = rnd();
  const phone = `09${tail.slice(0, 8)}`;

  const bad = await request(app).post(`${api}/students`).set(auth(staff)).send({ fullName: 'Thử', phone: '123' });
  assert.equal(bad.status, 422);
  assert.equal(bad.body.error.code, 'INVALID_STUDENT_INFO');

  const ok = await request(app).post(`${api}/students`).set(auth(staff)).send({ fullName: 'Học viên 100%_', phone: `+84${phone.slice(1)}` });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.phone, phone); // +84 được chuẩn hóa
  const dup = await request(app).post(`${api}/students`).set(auth(staff)).send({ fullName: 'Trùng', phone });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.error.code, 'DUPLICATE_VALUE');

  const byPhone = await request(app).get(`${api}/students?q=${encodeURIComponent(`+84${phone.slice(1)}`)}`).set(auth(staff));
  assert.ok(byPhone.body.items.some((s) => s.id === ok.body.id));
  const byName = await request(app).get(`${api}/students?q=${encodeURIComponent('100%_')}`).set(auth(staff));
  assert.ok(byName.body.items.some((s) => s.id === ok.body.id));
  const wild = await request(app).get(`${api}/students?q=${encodeURIComponent('%')}`).set(auth(staff));
  assert.equal(wild.body.items.filter((s) => !s.fullName.includes('%') && !s.phone.includes('%')).length, 0); // % không phải ký tự đại diện

  const id = ok.body.id;
  const detail = await request(app).get(`${api}/students/${id}`).set(auth(staff));
  assert.deepEqual(detail.body.registrations, []);
  assert.equal((await request(app).get(`${api}/students/999999`).set(auth(staff))).status, 404);
  assert.equal((await request(app).get(`${api}/students/abc`).set(auth(staff))).status, 400);

  const other = (await pool.query('SELECT phone FROM students WHERE id <> $1 LIMIT 1', [id])).rows[0].phone;
  assert.equal((await request(app).patch(`${api}/students/${id}`).set(auth(staff)).send({ phone: other })).status, 409);
  const patched = await request(app).patch(`${api}/students/${id}`).set(auth(staff)).send({ goal: 'Thi HSK' });
  assert.equal(patched.body.goal, 'Thi HSK');
  assert.equal(patched.body.phone, phone); // giữ nguyên
  assert.equal((await request(app).patch(`${api}/students/${id}`).set(auth(staff)).send({ phone: 'abc' })).status, 422);
  await pool.query('DELETE FROM students WHERE id = $1', [id]);
});
