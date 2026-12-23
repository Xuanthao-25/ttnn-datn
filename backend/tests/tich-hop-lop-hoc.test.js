// Test tích hợp Giai đoạn 4 (API-17..19). Cần CSDL riêng: TEST_DATABASE_URL.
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
const tokenOf = async (app) =>
  (await request(app).post(`${api}/auth/login`).send({ email: 'staff@trungtam.local', password: 'Staff@123' })).body.accessToken;
const tag = Date.now().toString(36).slice(-5).toUpperCase();
const sch = (weekday, startTime, endTime) => ({ weekday, startTime, endTime });

test('API-17/18: danh sách, chi tiết, chỗ đã chiếm và isFull', { skip }, async () => {
  const app = createApp();
  const t = await tokenOf(app);
  const list = await request(app).get(`${api}/classes?limit=100`).set(auth(t));
  assert.equal(list.status, 200);
  const hsk2 = list.body.items.find((c) => c.code === 'HSK2-T246-18');
  assert.ok(hsk2);
  assert.equal(hsk2.maxStudents, 3);
  assert.equal(hsk2.isFull, hsk2.availableSeats === 0);
  assert.equal(hsk2.occupiedSeats + hsk2.availableSeats, hsk2.maxStudents);
  assert.match(hsk2.schedules[0].startTime, /^\d{2}:\d{2}$/);
  assert.match(hsk2.startDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal((await request(app).get(`${api}/classes?status=FULL`).set(auth(t))).status, 400);
  assert.equal((await request(app).get(`${api}/classes?courseId=abc`).set(auth(t))).status, 400);
  assert.equal((await request(app).get(`${api}/classes/${hsk2.id}`).set(auth(t))).body.code, 'HSK2-T246-18');
  const nf = await request(app).get(`${api}/classes/999999`).set(auth(t));
  assert.equal(nf.status, 404);
  assert.equal(nf.body.error.code, 'CLASS_NOT_FOUND');
});

test('API-19: tạo lớp, lỗi ngôn ngữ, trùng lịch, giao dịch không để lại dữ liệu dở', { skip }, async () => {
  const app = createApp();
  const t = await tokenOf(app);
  const course = (await pool.query('SELECT c.id, p.language_id FROM courses c JOIN programs p ON p.id = c.program_id LIMIT 1')).rows[0];
  const teacher = (await pool.query(
    'SELECT t.id FROM teachers t JOIN teacher_languages tl ON tl.teacher_id = t.id WHERE tl.language_id = $1 AND t.is_active LIMIT 1',
    [course.language_id])).rows[0];
  const wrongTeacher = (await pool.query(
    'SELECT t.id FROM teachers t WHERE t.is_active AND NOT EXISTS (SELECT 1 FROM teacher_languages tl WHERE tl.teacher_id = t.id AND tl.language_id = $1) LIMIT 1',
    [course.language_id])).rows[0];

  const body = (code, extra = {}) => ({
    courseId: course.id, code: `${code}${tag}`, mode: 'ONLINE', startDate: '2031-03-01', maxStudents: 10,
    schedules: [sch(2, '18:00', '19:30')], ...extra,
  });
  const created = [];
  try {
    const noTeacher = await request(app).post(`${api}/classes`).set(auth(t)).send(body('A'));
    assert.equal(noTeacher.status, 201);
    assert.equal(noTeacher.body.status, 'UPCOMING');
    assert.equal(noTeacher.body.teacherId, null);
    assert.equal(noTeacher.body.availableSeats, 10);
    created.push(noTeacher.body.id);

    assert.equal((await request(app).post(`${api}/classes`).set(auth(t)).send(body('B', { mode: 'OFFLINE' }))).status, 400); // thiếu campus
    assert.equal((await request(app).post(`${api}/classes`).set(auth(t)).send(body('C', { courseId: 999999 }))).status, 400);
    assert.equal((await request(app).post(`${api}/classes`).set(auth(t)).send(body('A'))).body.error.code, 'DUPLICATE_VALUE');

    if (wrongTeacher) {
      const r = await request(app).post(`${api}/classes`).set(auth(t)).send(body('D', { teacherId: wrongTeacher.id }));
      assert.equal(r.status, 422);
      assert.equal(r.body.error.code, 'TEACHER_LANGUAGE_MISMATCH');
    }

    const first = await request(app).post(`${api}/classes`).set(auth(t)).send(body('E', { teacherId: teacher.id }));
    assert.equal(first.status, 201);
    created.push(first.body.id);
    // trùng giờ cùng thời kỳ
    const clash = await request(app).post(`${api}/classes`).set(auth(t))
      .send(body('F', { teacherId: teacher.id, schedules: [sch(2, '19:00', '20:30')] }));
    assert.equal(clash.status, 409);
    assert.equal(clash.body.error.code, 'TEACHER_SCHEDULE_CONFLICT');
    // tan 19:30 và học tiếp 19:30: không trùng
    const touch = await request(app).post(`${api}/classes`).set(auth(t))
      .send(body('G', { teacherId: teacher.id, schedules: [sch(2, '19:30', '21:00')] }));
    assert.equal(touch.status, 201);
    created.push(touch.body.id);
    // khác thời kỳ: không trùng
    const later = await request(app).post(`${api}/classes`).set(auth(t))
      .send(body('H', { teacherId: teacher.id, startDate: '2035-01-01' }));
    assert.equal(later.status, 201);
    created.push(later.body.id);
    // lớp bị từ chối không để lại dòng nào
    assert.equal((await pool.query('SELECT count(*) AS n FROM classes WHERE code = $1', [`F${tag}`])).rows[0].n, 0);
  } finally {
    await pool.query('DELETE FROM classes WHERE id = ANY($1::int[])', [created]);
  }
});

test('API-19: lớp CLOSED không tính vào trùng lịch', { skip }, async () => {
  const app = createApp();
  const t = await tokenOf(app);
  const course = (await pool.query('SELECT c.id, p.language_id FROM courses c JOIN programs p ON p.id = c.program_id LIMIT 1')).rows[0];
  const teacher = (await pool.query('SELECT tl.teacher_id AS id FROM teacher_languages tl JOIN teachers t ON t.id = tl.teacher_id WHERE tl.language_id = $1 AND t.is_active LIMIT 1', [course.language_id])).rows[0];
  const mk = (code) => ({ courseId: course.id, code: `${code}${tag}`, mode: 'ONLINE', startDate: '2032-03-01', maxStudents: 5, teacherId: teacher.id, schedules: [sch(3, '08:00', '09:00')] });
  const ids = [];
  try {
    const a = await request(app).post(`${api}/classes`).set(auth(t)).send(mk('X'));
    assert.equal(a.status, 201);
    ids.push(a.body.id);
    await pool.query("UPDATE classes SET status = 'CLOSED' WHERE id = $1", [a.body.id]);
    const b = await request(app).post(`${api}/classes`).set(auth(t)).send(mk('Y'));
    assert.equal(b.status, 201);
    ids.push(b.body.id);
  } finally {
    await pool.query('DELETE FROM classes WHERE id = ANY($1::int[])', [ids]);
  }
});
