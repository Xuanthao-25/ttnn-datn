// Ràng buộc giữa giáo viên, khóa học, lớp và trạng thái phiếu quá hạn (API-13, 16, 21, 22, 24).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { skip, pool, call, adminToken, staffToken, one, rand, randPhone, withCatalog, classBody } from './tro-giup.js';

after(() => pool?.end());

const result = (r) => [r.status, r.body.error?.code];
const setStatus = (id, status) => pool.query('UPDATE classes SET status = $2 WHERE id = $1', [id, status]);
async function newClass(c, extra) {
  const r = await call('post', '/classes', { token: await staffToken(), body: classBody(c, extra) });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.id;
}

test('API-16: không ngừng giáo viên hoặc bỏ ngôn ngữ đang dùng ở lớp chưa CLOSED', { skip }, () => withCatalog(async (c) => {
  const token = await adminToken();
  const patch = (body) => call('patch', `/teachers/${c.teacher}`, { token, body });
  const id = await newClass(c);
  assert.equal((await patch({ languageIds: [c.lang, 1] })).status, 200); // thêm ngôn ngữ thì được

  for (const status of ['UPCOMING', 'OPEN']) {
    await setStatus(id, status);
    const off = await patch({ isActive: false, fullName: 'Không được lưu' });
    assert.deepEqual([...result(off), off.body.error?.fields], [409, 'IN_USE', ['isActive']]);
    const drop = await patch({ languageIds: [1] });
    assert.deepEqual([...result(drop), drop.body.error?.fields], [409, 'IN_USE', ['languageIds']]);
  }
  const same = await patch({ languageIds: [c.lang], isActive: true }); // bỏ ngôn ngữ không dùng thì được
  assert.deepEqual([same.status, same.body.fullName, same.body.languageIds], [200, c.k, [c.lang]]);

  await setStatus(id, 'CLOSED');
  assert.deepEqual(result(await patch({ languageIds: [1], isActive: false })), [200, undefined]);
  assert.equal((await patch({ bio: 'Đã nghỉ' })).status, 200); // giáo viên đã ngừng vẫn sửa được hồ sơ
}));

test('API-13: không đổi ngôn ngữ khi khóa đã có lớp, kể cả lớp CLOSED', { skip }, () => withCatalog(async (c) => {
  const token = await adminToken();
  const move = (programId, levelId) => call('patch', `/courses/${c.course}`, { token, body: { programId, levelId } });
  // chưa có lớp thì đổi được (chương trình 1, trình độ 1 là tiếng Anh)
  assert.equal((await move(1, 1)).status, 200);
  assert.equal((await move(c.prog, c.level)).status, 200);

  await setStatus(await newClass(c), 'CLOSED');
  const r = await move(1, 1);
  assert.deepEqual([...result(r), r.body.error?.fields], [409, 'IN_USE', ['programId', 'levelId']]);
  // đổi chương trình trong cùng ngôn ngữ vẫn được
  const other = await one("INSERT INTO programs (language_id, name, type) VALUES ($1, 'Khác', 'KIDS') RETURNING id", [c.lang]);
  assert.equal((await call('patch', `/courses/${c.course}`, { token, body: { programId: other.id } })).status, 200);
}));

test('API-13: đổi totalSessions phải kiểm tra lại trùng lịch của lớp chưa CLOSED', { skip }, () => withCatalog(async (c) => {
  const token = await adminToken();
  const resize = (totalSessions) => call('patch', `/courses/${c.course}`, { token, body: { totalSessions } });
  await newClass(c); // thứ hai hằng tuần từ 07/01/2030; buổi 12 là 25/03, buổi 13 là 01/04
  const later = await newClass(c, { startDate: '2030-04-01' });
  await newClass(c, { teacherId: null }); // lớp chưa có giáo viên không gây trùng

  assert.equal((await resize(12)).status, 200);
  assert.deepEqual(result(await resize(13)), [409, 'TEACHER_SCHEDULE_CONFLICT']);
  assert.equal((await one('SELECT total_sessions AS n FROM courses WHERE id = $1', [c.course])).n, 12); // đã hoàn tác
  await setStatus(later, 'CLOSED');
  assert.equal((await resize(13)).status, 200);
}));

test('API-13 và API-19 đồng thời: không để lọt lịch trùng', { skip }, () => withCatalog(async (c) => {
  const [admin, staff] = [await adminToken(), await staffToken()];
  await newClass(c);
  for (let i = 0; i < 8; i += 1) {
    const [resized, created] = await Promise.all([
      call('patch', `/courses/${c.course}`, { token: admin, body: { totalSessions: 13 } }),
      call('post', '/classes', { token: staff, body: classBody(c, { startDate: '2030-04-01' }) }),
    ]);
    assert.deepEqual([resized.status, created.status].sort((a, b) => b - a)[0], 409, `lần ${i}: ${resized.status}, ${created.status}`);
    if (created.status === 201) await pool.query('DELETE FROM classes WHERE id = $1', [created.body.id]);
    await pool.query('UPDATE courses SET total_sessions = 10 WHERE id = $1', [c.course]);
  }
}));

test('API-21: UPCOMING sang OPEN kiểm tra giáo viên như khi mở lại lớp', { skip }, () => withCatalog(async (c) => {
  const token = await staffToken();
  const id = await newClass(c);
  const open = () => call('patch', `/classes/${id}/status`, { token, body: { status: 'OPEN' } });

  // Dữ liệu cũ hoặc sửa thẳng CSDL có thể khiến lớp UPCOMING không còn hợp lệ
  await pool.query('UPDATE teachers SET is_active = FALSE WHERE id = $1', [c.teacher]);
  assert.deepEqual(result(await open()), [400, 'VALIDATION_ERROR']);
  await pool.query('UPDATE teachers SET is_active = TRUE WHERE id = $1', [c.teacher]);

  await pool.query('DELETE FROM teacher_languages WHERE teacher_id = $1', [c.teacher]);
  assert.deepEqual(result(await open()), [422, 'TEACHER_LANGUAGE_MISMATCH']);
  await pool.query('INSERT INTO teacher_languages VALUES ($1, $2)', [c.teacher, c.lang]);

  const other = await newClass(c, { startDate: '2031-01-06' });
  await pool.query("UPDATE classes SET start_date = '2030-01-07' WHERE id = $1", [other]);
  assert.deepEqual(result(await open()), [409, 'TEACHER_SCHEDULE_CONFLICT']);
  assert.equal((await one('SELECT status FROM classes WHERE id = $1', [id])).status, 'UPCOMING');
  await setStatus(other, 'CLOSED');
  assert.equal((await open()).body.status, 'OPEN');
}));

test('API-22/24: phiếu HOLD quá hạn hiển thị và lọc như EXPIRED', { skip }, () => withCatalog(async (c) => {
  const token = await staffToken();
  const classId = await newClass(c);
  const student = await one("INSERT INTO students (full_name, phone) VALUES ('Học Viên', $1) RETURNING id", [randPhone()]);
  const add = async (hold, expires) => (await one(`INSERT INTO registrations
      (code, student_id, class_id, source, status, contact_full_name, contact_email, hold_at, expires_at)
    VALUES ($1, $2, $3, 'STAFF', 'HOLD', 'x', 'x@test.local', now() + $4::interval, now() + $5::interval) RETURNING id`,
  [`GC-300107-${rand().slice(0, 4)}`, student.id, classId, hold, expires])).id;
  try {
    const overdue = await add('-2 hours', '-1 hour');
    const live = await add('0', '1 day');
    const list = async (q) => {
      const { body } = await call('get', `/classes/${classId}/registrations?${q}`, { token });
      return [body.items.map((r) => [r.id, r.status]), body.meta.total];
    };
    assert.deepEqual(await list(''), [[[live, 'HOLD'], [overdue, 'EXPIRED']], 2]);
    assert.deepEqual(await list('status=HOLD'), [[[live, 'HOLD']], 1]);
    assert.deepEqual(await list('status=EXPIRED'), [[[overdue, 'EXPIRED']], 1]);
    const detail = await call('get', `/students/${student.id}`, { token });
    assert.deepEqual(detail.body.registrations.map((r) => [r.id, r.status]), [[live, 'HOLD'], [overdue, 'EXPIRED']]);
    assert.equal((await one('SELECT status FROM registrations WHERE id = $1', [overdue])).status, 'HOLD'); // chỉ đọc
  } finally {
    await pool.query('DELETE FROM registrations WHERE student_id = $1', [student.id]);
    await pool.query('DELETE FROM students WHERE id = $1', [student.id]);
  }
}));
