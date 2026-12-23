// Test tích hợp Giai đoạn 5 (API-20..22). Cần CSDL riêng: TEST_DATABASE_URL.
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
const tag = Date.now().toString(36).slice(-5).toUpperCase();
const sch = (weekday, startTime, endTime) => ({ weekday, startTime, endTime });

async function setup(app) {
  const t = (await request(app).post(`${api}/auth/login`).send({ email: 'staff@trungtam.local', password: 'Staff@123' })).body.accessToken;
  const course = (await pool.query('SELECT c.id, p.language_id FROM courses c JOIN programs p ON p.id = c.program_id LIMIT 1')).rows[0];
  const teachers = (await pool.query(
    'SELECT t.id FROM teachers t JOIN teacher_languages tl ON tl.teacher_id = t.id WHERE tl.language_id = $1 AND t.is_active ORDER BY t.id LIMIT 2',
    [course.language_id])).rows;
  return { t, course, teachers };
}
const mk = (course, code, extra = {}) => ({
  courseId: course.id, code: `${code}${tag}`, mode: 'ONLINE', startDate: '2033-03-07', maxStudents: 5,
  schedules: [sch(2, '18:00', '19:30')], ...extra,
});

test('API-20: PATCH giữ giá trị cũ, kiểm tra trên giá trị gộp, MAX_STUDENTS_TOO_LOW', { skip }, async () => {
  const app = createApp();
  const { t, course, teachers } = await setup(app);
  const ids = [];
  try {
    const a = await request(app).post(`${api}/classes`).set(auth(t)).send(mk(course, 'P', { teacherId: teachers[0].id }));
    ids.push(a.body.id);
    const patched = await request(app).patch(`${api}/classes/${a.body.id}`).set(auth(t)).send({ maxStudents: 8 });
    assert.equal(patched.status, 200);
    assert.equal(patched.body.maxStudents, 8);
    assert.equal(patched.body.code, `P${tag}`);
    assert.equal(patched.body.schedules.length, 1);

    // sĩ số < số chỗ đã chiếm
    const st = (await pool.query('SELECT id FROM students LIMIT 2')).rows;
    for (const s of st) {
      await pool.query(`INSERT INTO registrations (code, student_id, class_id, source, status, contact_full_name, contact_email, hold_at, expires_at)
        VALUES ($1,$2,$3,'STAFF','HOLD','x','x@x.vn', now(), now() + interval '1 day')`, [`GC-330307-${tag.slice(0, 3)}${s.id % 10}`, s.id, a.body.id]);
    }
    const low = await request(app).patch(`${api}/classes/${a.body.id}`).set(auth(t)).send({ maxStudents: 1 });
    assert.equal(low.status, 409);
    assert.equal(low.body.error.code, 'MAX_STUDENTS_TOO_LOW');
    assert.equal((await request(app).patch(`${api}/classes/${a.body.id}`).set(auth(t)).send({ maxStudents: 2 })).status, 200);

    // OFFLINE phải có campus trên giá trị gộp
    assert.equal((await request(app).patch(`${api}/classes/${a.body.id}`).set(auth(t)).send({ mode: 'OFFLINE' })).status, 400);
    // trùng lịch trên giá trị gộp, loại trừ chính lớp đó
    const b = await request(app).post(`${api}/classes`).set(auth(t)).send(mk(course, 'Q', { teacherId: teachers[0].id, schedules: [sch(3, '18:00', '19:30')] }));
    ids.push(b.body.id);
    const clash = await request(app).patch(`${api}/classes/${b.body.id}`).set(auth(t)).send({ schedules: [sch(2, '19:00', '20:00')] });
    assert.equal(clash.status, 409);
    assert.equal(clash.body.error.code, 'TEACHER_SCHEDULE_CONFLICT');
    const self = await request(app).patch(`${api}/classes/${b.body.id}`).set(auth(t)).send({ schedules: [sch(3, '18:30', '20:00')] });
    assert.equal(self.status, 200); // không tự xung đột với chính nó
    assert.equal((await request(app).patch(`${api}/classes/999999`).set(auth(t)).send({})).status, 404);
  } finally {
    await pool.query('DELETE FROM registrations WHERE class_id = ANY($1::int[])', [ids]);
    await pool.query('DELETE FROM classes WHERE id = ANY($1::int[])', [ids]);
  }
});

test('API-21: chuyển trạng thái, mở lớp cần giáo viên, mở lại phải kiểm tra trùng lịch', { skip }, async () => {
  const app = createApp();
  const { t, course, teachers } = await setup(app);
  const ids = [];
  try {
    const a = await request(app).post(`${api}/classes`).set(auth(t)).send(mk(course, 'S'));
    ids.push(a.body.id);
    const status = (id, s) => request(app).patch(`${api}/classes/${id}/status`).set(auth(t)).send({ status: s });
    assert.equal((await status(a.body.id, 'OPEN')).body.error.code, 'INVALID_STATUS_TRANSITION'); // chưa có giáo viên
    assert.equal((await status(a.body.id, 'UPCOMING')).status, 409); // cùng trạng thái
    assert.equal((await status(a.body.id, 'FULL')).status, 400);
    await request(app).patch(`${api}/classes/${a.body.id}`).set(auth(t)).send({ teacherId: teachers[0].id });
    assert.equal((await status(a.body.id, 'OPEN')).body.status, 'OPEN');
    const noTeacher = await request(app).patch(`${api}/classes/${a.body.id}`).set(auth(t)).send({ teacherId: null });
    assert.equal(noTeacher.status, 409); // không bỏ giáo viên của lớp OPEN
    assert.equal((await status(a.body.id, 'UPCOMING')).status, 409); // OPEN → UPCOMING không cho
    assert.equal((await status(a.body.id, 'CLOSED')).body.status, 'CLOSED');

    // trong lúc A đóng, tạo B trùng lịch cùng giáo viên → hợp lệ; mở lại A phải bị chặn
    const b = await request(app).post(`${api}/classes`).set(auth(t)).send(mk(course, 'T', { teacherId: teachers[0].id }));
    assert.equal(b.status, 201);
    ids.push(b.body.id);
    const reopen = await status(a.body.id, 'OPEN');
    assert.equal(reopen.status, 409);
    assert.equal(reopen.body.error.code, 'TEACHER_SCHEDULE_CONFLICT');
    assert.equal((await status(999999, 'OPEN')).status, 404);
  } finally {
    await pool.query('DELETE FROM classes WHERE id = ANY($1::int[])', [ids]);
  }
});

test('API-22: phiếu của lớp, lọc trạng thái, phân trang', { skip }, async () => {
  const app = createApp();
  const { t } = await setup(app);
  const cls = (await pool.query("SELECT id FROM classes WHERE code = 'HSK2-T246-18'")).rows[0];
  const all = await request(app).get(`${api}/classes/${cls.id}/registrations`).set(auth(t));
  assert.equal(all.status, 200);
  assert.ok(all.body.items.every((r) => r.classId === cls.id && r.classCode === 'HSK2-T246-18'));
  const held = await request(app).get(`${api}/classes/${cls.id}/registrations?status=HOLD&limit=1`).set(auth(t));
  assert.ok(held.body.items.every((r) => r.status === 'HOLD'));
  assert.equal(held.body.meta.limit, 1);
  assert.equal((await request(app).get(`${api}/classes/${cls.id}/registrations?status=XYZ`).set(auth(t))).status, 400);
  assert.equal((await request(app).get(`${api}/classes/999999/registrations`).set(auth(t))).status, 404);
});
