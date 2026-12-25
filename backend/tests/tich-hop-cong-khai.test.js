// API-27..30: danh sách và chi tiết khóa, lớp công khai (không gửi token).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { skip, pool, call, one, rand, randPhone, withCatalog } from './tro-giup.js';

after(() => pool?.end());

const get = (path) => call('get', `/public${path}`);
const result = (r) => [r.status, r.body.error?.code];
const ids = (r) => {
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body.items.map((i) => i.id);
};
const hideCourse = (id) => pool.query('UPDATE courses SET is_active = FALSE WHERE id = $1', [id]);

/** Chèn thẳng lớp vào CSDL test, mặc định OPEN, ONLINE, học thứ hai. */
async function newClass(c, { status = 'OPEN', mode = 'ONLINE', max = 5, weekdays = [2] } = {}) {
  const { id } = await one(`INSERT INTO classes (course_id, teacher_id, code, mode, campus, start_date, max_students, status)
    VALUES ($1, $2, $3, $4, $5, '2030-01-07', $6, $7) RETURNING id`,
  [c.course, c.teacher, `L${rand()}`, mode, mode === 'OFFLINE' ? 'Cơ sở 1' : null, max, status]);
  await pool.query(`INSERT INTO class_schedules (class_id, weekday, start_time, end_time)
    SELECT $1, w, '18:00', '19:30' FROM unnest($2::int[]) AS w`, [id, weekdays]);
  return id;
}

/** Phiếu HOLD của học viên mới; hours âm là đã quá hạn. Trả về hàm dọn. */
async function hold(classId, hours) {
  const student = (await one("INSERT INTO students (full_name, phone) VALUES ('Khách thử', $1) RETURNING id", [randPhone()])).id;
  await pool.query(`INSERT INTO registrations (code, student_id, class_id, source, contact_full_name, contact_email, hold_at, expires_at)
    VALUES ($1, $2, $3, 'STAFF', 'Khách thử', 'khach@example.com', now() - INTERVAL '3 days', now() + $4 * INTERVAL '1 hour')`,
  [`GC-300101-${rand().slice(0, 4)}`, student, classId, hours]);
  return async () => {
    await pool.query('DELETE FROM registrations WHERE student_id = $1', [student]);
    await pool.query('DELETE FROM students WHERE id = $1', [student]);
  };
}

test('API-27: chỉ trả khóa đang kích hoạt, lọc và phân trang', { skip }, () => withCatalog(async (c) => {
  const hidden = (await one(`INSERT INTO courses (program_id, level_id, code, name, tuition_fee, total_sessions, session_minutes, is_active)
    VALUES ($1, $2, $3, 'Khóa ẩn', 1, 10, 90, FALSE) RETURNING id`, [c.prog, c.level, `H${c.k}`])).id;
  const r = await get(`/courses?languageId=${c.lang}`);
  assert.deepEqual(ids(r), [c.course]);
  assert.deepEqual(r.body.meta, { page: 1, limit: 20, total: 1 });
  assert.deepEqual(r.body.items[0], {
    id: c.course, programId: c.prog, levelId: c.level, code: c.k, name: c.k, tuitionFee: 1000000,
    totalSessions: 10, sessionMinutes: 90, description: null, isActive: true,
  });
  // không lộ khóa ẩn kể cả khi khách tự gửi isActive=false
  assert.deepEqual(ids(await get(`/courses?languageId=${c.lang}&isActive=false`)), [c.course]);

  assert.deepEqual(ids(await get(`/courses?levelId=${c.level}&programType=KIDS`)), [c.course]);
  assert.deepEqual(ids(await get(`/courses?levelId=${c.level}&programType=BUSINESS`)), []);
  assert.deepEqual(ids(await get(`/courses?levelId=${c.level}&programType=KHONG_CO`)), []);

  await pool.query('UPDATE courses SET is_active = TRUE WHERE id = $1', [hidden]);
  const page2 = await get(`/courses?languageId=${c.lang}&page=2&limit=1`);
  assert.deepEqual(ids(page2), [hidden]);
  assert.deepEqual(page2.body.meta, { page: 2, limit: 1, total: 2 });
}));

test('API-28: chi tiết khóa đang kích hoạt; khóa ẩn và khóa không tồn tại đều 404', { skip }, () => withCatalog(async (c) => {
  const r = await get(`/courses/${c.course}`);
  assert.deepEqual([r.status, r.body.id, r.body.tuitionFee, r.body.isActive], [200, c.course, 1000000, true]);
  await hideCourse(c.course);
  const hidden = await get(`/courses/${c.course}`);
  const missing = await get('/courses/2147483647');
  assert.deepEqual(result(hidden), [404, 'NOT_FOUND']);
  assert.deepEqual(hidden.body, missing.body); // không phân biệt được khóa ẩn với khóa không có
}));

test('API-29: chỉ lớp OPEN của khóa đang kích hoạt, lọc và phân trang', { skip }, () => withCatalog(async (c) => {
  const online = await newClass(c, { weekdays: [2, 4] });
  const offline = await newClass(c, { mode: 'OFFLINE', weekdays: [8] });
  await newClass(c, { status: 'UPCOMING' });
  await newClass(c, { status: 'CLOSED' });
  const list = (q = '') => get(`/classes?courseId=${c.course}${q}`);

  const r = await list();
  assert.deepEqual(ids(r), [online, offline]);
  assert.deepEqual(r.body.meta, { page: 1, limit: 20, total: 2 });
  assert.deepEqual(ids(await list('&mode=OFFLINE')), [offline]);
  assert.deepEqual(ids(await list('&weekday=8')), [offline]);
  const thu4 = await list('&weekday=4');
  assert.deepEqual(ids(thu4), [online]);
  assert.deepEqual(thu4.body.items[0].schedules.map((s) => s.weekday), [2, 4]); // vẫn trả đủ lịch của lớp
  assert.deepEqual(ids(await list('&weekday=5')), []);
  const page2 = await list('&page=2&limit=1');
  assert.deepEqual(ids(page2), [offline]);
  assert.deepEqual(page2.body.meta, { page: 2, limit: 1, total: 2 });

  await hideCourse(c.course);
  const hidden = await list();
  assert.deepEqual([ids(hidden), hidden.body.meta.total], [[], 0]);
}));

test('API-29, 30: lớp hết chỗ vẫn hiện availableSeats = 0; HOLD quá hạn không chiếm chỗ', { skip }, () => withCatalog(async (c) => {
  const id = await newClass(c, { max: 1 });
  const seats = async () => {
    const list = await get(`/classes?courseId=${c.course}`);
    assert.deepEqual(ids(list), [id]);
    return [list.body.items[0].availableSeats, (await get(`/classes/${id}`)).body.availableSeats];
  };
  const cleanups = [];
  try {
    assert.deepEqual(await seats(), [1, 1]);
    cleanups.push(await hold(id, -1));
    assert.deepEqual(await seats(), [1, 1]);
    cleanups.push(await hold(id, 48));
    assert.deepEqual(await seats(), [0, 0]);
  } finally {
    for (const clean of cleanups) await clean();
  }
}));

test('API-29, 30: đúng các trường PublicClass, không có SĐT hay email giáo viên', { skip }, () => withCatalog(async (c) => {
  await pool.query("UPDATE teachers SET phone = '0987654321', email = 'bi-mat@example.com' WHERE id = $1", [c.teacher]);
  const id = await newClass(c, { mode: 'OFFLINE' });
  const { code } = await one('SELECT code FROM classes WHERE id = $1', [id]);
  const detail = await get(`/classes/${id}`);
  assert.equal(detail.status, 200);
  assert.deepEqual(detail.body, {
    id, code, courseName: c.k, teacherName: c.k, mode: 'OFFLINE', campus: 'Cơ sở 1', startDate: '2030-01-07',
    tuitionFee: 1000000, availableSeats: 5, schedules: [{ weekday: 2, startTime: '18:00', endTime: '19:30' }],
  });
  const list = await get(`/classes?courseId=${c.course}`);
  assert.deepEqual(list.body.items, [detail.body]);
  for (const r of [detail, list]) assert.doesNotMatch(r.text, /0987654321|bi-mat@example\.com/);
}));

test('API-30: lớp chưa mở, đã đóng, thuộc khóa ẩn hoặc không tồn tại đều 404', { skip }, () => withCatalog(async (c) => {
  const open = await newClass(c);
  const others = [await newClass(c, { status: 'UPCOMING' }), await newClass(c, { status: 'CLOSED' }), 2147483647];
  assert.equal((await get(`/classes/${open}`)).status, 200);
  for (const id of others) assert.deepEqual(result(await get(`/classes/${id}`)), [404, 'CLASS_NOT_FOUND']);
  await hideCourse(c.course);
  assert.deepEqual(result(await get(`/classes/${open}`)), [404, 'CLASS_NOT_FOUND']);
}));

test('API-27..30: tham số sai trả 400 và nêu đúng trường', { skip }, async () => {
  for (const [path, field] of [
    ['/courses?languageId=abc', 'languageId'], ['/courses?levelId=0', 'levelId'], ['/courses?limit=101', 'limit'],
    ['/courses/abc', 'id'],
    ['/classes?courseId=abc', 'courseId'], ['/classes?weekday=1', 'weekday'], ['/classes?weekday=9', 'weekday'],
    ['/classes?mode=HYBRID', 'mode'], ['/classes?page=0', 'page'],
    ['/classes/1.5', 'id'],
  ]) {
    const r = await get(path);
    assert.deepEqual([...result(r), r.body.error?.fields], [400, 'VALIDATION_ERROR', [field]], path);
  }
});
