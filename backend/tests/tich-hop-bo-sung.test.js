// Bổ sung các nhánh chưa được phủ của API-08..35. Mỗi test tự tạo và tự dọn dữ liệu của mình.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { skip, pool, call, adminToken, staffToken, one, rand, randPhone } from './tro-giup.js';

after(() => pool?.end());

/** Tạo ngôn ngữ, chương trình, trình độ, khóa, giáo viên riêng rồi dọn sạch sau khi chạy fn. */
async function withCatalog(fn) {
  const k = rand();
  const lang = (await one('INSERT INTO languages (code, name) VALUES ($1, $1) RETURNING id', [k])).id;
  const prog = (await one("INSERT INTO programs (language_id, name, type) VALUES ($1, $2, 'KIDS') RETURNING id", [lang, k])).id;
  const level = (await one('INSERT INTO levels (language_id, code, name, rank_order) VALUES ($1, $2, $2, 1) RETURNING id', [lang, k])).id;
  const course = (await one(`INSERT INTO courses (program_id, level_id, code, name, tuition_fee, total_sessions, session_minutes)
    VALUES ($1, $2, $3, $3, 1000000, 10, 90) RETURNING id`, [prog, level, k])).id;
  const teacher = (await one('INSERT INTO teachers (full_name) VALUES ($1) RETURNING id', [k])).id;
  await pool.query('INSERT INTO teacher_languages VALUES ($1, $2)', [teacher, lang]);
  try {
    await fn({ k, lang, prog, level, course, teacher });
  } finally {
    await pool.query('DELETE FROM registrations WHERE class_id IN (SELECT id FROM classes WHERE course_id = $1)', [course]);
    await pool.query('DELETE FROM classes WHERE course_id = $1', [course]);
    await pool.query('DELETE FROM courses WHERE program_id IN (SELECT id FROM programs WHERE language_id = $1)', [lang]);
    await pool.query('DELETE FROM teachers WHERE id = $1', [teacher]);
    await pool.query('DELETE FROM programs WHERE language_id = $1', [lang]);
    await pool.query('DELETE FROM levels WHERE language_id = $1', [lang]);
    await pool.query('DELETE FROM languages WHERE id = $1', [lang]);
  }
}
const classBody = (c, extra = {}) => ({
  courseId: c.course, teacherId: c.teacher, code: `L${rand()}`, mode: 'ONLINE', startDate: '2030-01-07', maxStudents: 5,
  schedules: [{ weekday: 2, startTime: '18:00', endTime: '19:30' }], ...extra,
});

test('API-08/09: chương trình', { skip }, () => withCatalog(async (c) => {
  const token = await adminToken();
  const body = { languageId: c.lang, name: 'Thiếu nhi', type: 'KIDS' };
  const ok = await call('post', '/programs', { token, body });
  assert.equal(ok.status, 201);
  assert.deepEqual(ok.body, { id: ok.body.id, ...body });
  assert.equal((await call('post', '/programs', { token, body })).body.error.code, 'DUPLICATE_VALUE');
  assert.deepEqual((await call('post', '/programs', { token, body: { ...body, type: 'KHAC' } })).body.error.fields, ['type']);
  assert.equal((await call('post', '/programs', { token, body: { ...body, languageId: 999999 } })).status, 400);
  // chưa có khóa dùng thì được đổi ngôn ngữ
  const moved = await call('patch', `/programs/${ok.body.id}`, { token, body: { languageId: 1, name: c.k } });
  assert.deepEqual([moved.status, moved.body.languageId, moved.body.type], [200, 1, 'KIDS']);
  await pool.query('DELETE FROM programs WHERE id = $1', [ok.body.id]);
  assert.equal((await call('patch', '/programs/999999', { token, body: {} })).status, 404);
}));

test('API-08/09: trình độ', { skip }, () => withCatalog(async (c) => {
  const token = await adminToken();
  const body = { languageId: c.lang, code: 'B1', name: 'Trung cấp', rankOrder: 2 };
  const ok = await call('post', '/levels', { token, body });
  assert.equal(ok.status, 201);
  assert.equal((await call('post', '/levels', { token, body: { ...body, rankOrder: 3 } })).status, 409); // trùng mã
  assert.equal((await call('post', '/levels', { token, body: { ...body, code: 'B2' } })).status, 409); // trùng thứ hạng
  assert.deepEqual((await call('post', '/levels', { token, body: { ...body, rankOrder: 0 } })).body.error.fields, ['rankOrder']);
  const inUse = await call('patch', `/levels/${c.level}`, { token, body: { languageId: 1 } });
  assert.deepEqual([inUse.status, inUse.body.error.code], [409, 'IN_USE']);
  assert.equal((await call('patch', `/levels/${c.level}`, { token, body: { name: 'Mới' } })).body.name, 'Mới');
  // danh sách lọc theo ngôn ngữ, sắp theo rankOrder
  assert.deepEqual((await call('get', `/levels?languageId=${c.lang}`)).body.map((l) => l.rankOrder), [1, 2]);
}));

test('API-10/13: lọc, phân trang và quyền của khóa học', { skip }, () => withCatalog(async (c) => {
  const [admin, staff] = [await adminToken(), await staffToken()];
  const second = await call('post', '/courses', { token: admin, body: {
    programId: c.prog, levelId: c.level, code: `${c.k}2`, name: 'Khóa 2', tuitionFee: 0, totalSessions: 1, sessionMinutes: 1 } });
  assert.equal(second.status, 201);
  const get = async (q) => (await call('get', `/courses?${q}`, { token: staff })).body;
  assert.equal((await get(`languageId=${c.lang}`)).meta.total, 2);
  assert.equal((await get(`levelId=${c.level}`)).meta.total, 2);
  const [p1, p2, p3] = await Promise.all([1, 2, 3].map((p) => get(`languageId=${c.lang}&limit=1&page=${p}`)));
  assert.deepEqual([p1.items[0].id, p2.items[0].id, p3.items.length, p3.meta.total], [c.course, second.body.id, 0, 2]);
  assert.equal((await call('patch', `/courses/${c.course}`, { token: staff, body: { name: 'x' } })).status, 403);
  assert.equal((await call('patch', '/courses/999999', { token: admin, body: {} })).status, 404);
}));

test('API-16: lỗi ngôn ngữ thì hoàn tác toàn bộ, NV không được sửa', { skip }, () => withCatalog(async (c) => {
  const [admin, staff] = [await adminToken(), await staffToken()];
  const bad = await call('patch', `/teachers/${c.teacher}`, { token: admin, body: { fullName: 'Tên mới', languageIds: [c.lang, 999999] } });
  assert.equal(bad.status, 400);
  const { items: [t] } = (await call('get', `/teachers?languageId=${c.lang}`, { token: staff })).body;
  assert.deepEqual([t.fullName, t.languageIds], [c.k, [c.lang]]);
  assert.equal((await call('patch', `/teachers/${c.teacher}`, { token: staff, body: { bio: 'x' } })).status, 403);
}));

test('API-17/19/20: lọc lớp, giáo viên không hợp lệ, đổi giáo viên sai ngôn ngữ', { skip }, () => withCatalog(async (c) => {
  const token = await staffToken();
  const made = await call('post', '/classes', { token, body: classBody(c) });
  assert.equal(made.status, 201);
  assert.equal((await call('get', `/classes?courseId=${c.course}&status=UPCOMING`, { token })).body.meta.total, 1);
  assert.equal((await call('get', `/classes?courseId=${c.course}&status=OPEN`, { token })).body.meta.total, 0);

  const mismatch = await call('patch', `/classes/${made.body.id}`, { token, body: { teacherId: 3 } });
  assert.deepEqual([mismatch.status, mismatch.body.error.code], [422, 'TEACHER_LANGUAGE_MISMATCH']);
  assert.equal((await call('post', '/classes', { token, body: classBody(c, { teacherId: 999999 }) })).status, 400);
  await pool.query('UPDATE teachers SET is_active = FALSE WHERE id = $1', [c.teacher]);
  assert.equal((await call('post', '/classes', { token, body: classBody(c, { startDate: '2035-01-01' }) })).status, 400);
}));

test('API-19: hai yêu cầu đồng thời gán cùng giáo viên, trùng giờ, chỉ một thành công', { skip }, () => withCatalog(async (c) => {
  const token = await staffToken();
  const rs = await Promise.all([1, 2, 3, 4].map(() => call('post', '/classes', { token, body: classBody(c) })));
  assert.deepEqual(rs.map((r) => r.status).sort(), [201, 409, 409, 409]);
  assert.ok(rs.filter((r) => r.status === 409).every((r) => r.body.error.code === 'TEACHER_SCHEDULE_CONFLICT'));
}));

test('API-24/25/26: lịch sử phiếu, trình độ tự khai, xóa trường bằng null', { skip }, () => withCatalog(async (c) => {
  const token = await staffToken();
  const phone = randPhone();
  const s = await call('post', '/students', { token, body: { fullName: 'Học Viên', phone, email: 'hv@test.local', declaredLevelId: c.level } });
  assert.equal(s.status, 201);
  try {
    assert.equal((await call('post', '/students', { token, body: { fullName: 'Học Viên', phone: randPhone(), declaredLevelId: 999999 } })).status, 400);
    const cls = await one(`INSERT INTO classes (course_id, teacher_id, code, mode, start_date, max_students, status)
      VALUES ($1, $2, $3, 'ONLINE', '2030-01-07', 5, 'OPEN') RETURNING id`, [c.course, c.teacher, `L${c.k}`]);
    const reg = await call('post', '/registrations', { token, body: { classId: cls.id, student: { fullName: 'Học Viên', phone, email: 'hv@test.local' } } });
    assert.equal(reg.status, 201);
    const detail = await call('get', `/students/${s.body.id}`, { token });
    assert.deepEqual(detail.body.registrations.map((r) => [r.code, r.classCode, r.status]), [[reg.body.code, `L${c.k}`, 'HOLD']]);
    const cleared = await call('patch', `/students/${s.body.id}`, { token, body: { email: null, declaredLevelId: null } });
    assert.deepEqual([cleared.body.email, cleared.body.declaredLevelId, cleared.body.fullName], [null, null, 'Học Viên']);
  } finally {
    await pool.query('DELETE FROM registrations WHERE student_id = $1', [s.body.id]);
    await pool.query('DELETE FROM students WHERE id = $1', [s.body.id]);
  }
}));

test('API-31/35: khóa bị ẩn thì không đăng ký được; HOLD quá hạn nhả chỗ và cho đăng ký lại', { skip }, () => withCatalog(async (c) => {
  const token = await staffToken();
  const phone = randPhone();
  const { id: classId } = await one(`INSERT INTO classes (course_id, teacher_id, code, mode, start_date, max_students, status)
    VALUES ($1, $2, $3, 'ONLINE', '2030-01-07', 1, 'OPEN') RETURNING id`, [c.course, c.teacher, `L${c.k}`]);
  const create = () => call('post', '/registrations', { token, body: { classId, student: { fullName: 'Học Viên', phone, email: 'hv@test.local' } } });
  try {
    await pool.query('UPDATE courses SET is_active = FALSE WHERE id = $1', [c.course]);
    assert.equal((await call('post', '/registrations/check-eligibility', { body: { classId } })).body.reasonCode, 'CLASS_NOT_OPEN');
    assert.equal((await create()).body.error.code, 'CLASS_NOT_OPEN');
    await pool.query('UPDATE courses SET is_active = TRUE WHERE id = $1', [c.course]);

    const first = await create();
    assert.equal(first.status, 201);
    assert.equal((await create()).body.error.code, 'CLASS_FULL'); // hết chỗ được xét trước trùng phiếu
    await pool.query("UPDATE registrations SET hold_at = now() - interval '2 hours', expires_at = now() - interval '1 hour' WHERE id = $1", [first.body.id]);
    assert.equal((await create()).status, 201); // job chưa chạy vẫn được (BR-09)
  } finally {
    await pool.query('DELETE FROM registrations WHERE class_id = $1', [classId]);
    await pool.query('DELETE FROM students WHERE phone = $1', [phone]);
  }
}));

// ---- Giá trị biên: dữ liệu sai của người dùng phải trả 400, không được thành 500 ----
test('biên: học phí vượt NUMERIC(12,0) trả 400', { skip }, () => withCatalog(async (c) => {
  const r = await call('post', '/courses', { token: await adminToken(), body: {
    programId: c.prog, levelId: c.level, code: `${c.k}9`, name: 'x', tuitionFee: 1_000_000_000_000, totalSessions: 1, sessionMinutes: 1 } });
  assert.equal(r.status, 400);
}));

test('biên: ngày khai giảng năm 0000 trả 400', { skip }, () => withCatalog(async (c) => {
  const r = await call('post', '/classes', { token: await staffToken(), body: classBody(c, { teacherId: null, startDate: '0000-01-01' }) });
  assert.equal(r.status, 400);
}));

test('biên: ký tự NUL trong từ khóa tìm kiếm trả 400', { skip }, async () => {
  assert.equal((await call('get', '/students?q=%00', { token: await staffToken() })).status, 400);
});
