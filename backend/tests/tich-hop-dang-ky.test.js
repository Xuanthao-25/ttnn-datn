// Test tích hợp Giai đoạn 8 (API-31..37). Cần CSDL riêng: TEST_DATABASE_URL.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

const url = process.env.TEST_DATABASE_URL;
const skip = url ? false : 'Bỏ qua: chưa đặt TEST_DATABASE_URL';
if (url) process.env.DATABASE_URL = url;
const { createApp } = skip ? {} : await import('../src/app.js');
const { pool } = skip ? {} : await import('../src/db/pool.js');
const { lookupLimiter } = skip ? {} : await import('../src/modules/registrations/registrations.service.js');
after(() => pool?.end());

const api = '/api/v1';
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const tag = Date.now().toString(36).slice(-4).toUpperCase();
let seq = 0;
const newPhone = () => `09${String(Date.now() % 1e5).padStart(5, '0')}${String(seq++).padStart(3, '0')}`; // 10 số, duy nhất trong lần chạy
const tokenOf = async (app, email, pw) => (await request(app).post(`${api}/auth/login`).send({ email, password: pw })).body.accessToken;

/** Tạo lớp OPEN trực tiếp trong CSDL để không phụ thuộc API-19. */
async function makeClass(code, { max = 5, status = 'OPEN', courseId = 1 } = {}) {
  const { rows } = await pool.query(
    `INSERT INTO classes (course_id, teacher_id, code, mode, campus, start_date, max_students, status)
     VALUES ($1, 1, $2, 'ONLINE', NULL, current_date + 60, $3, $4) RETURNING id`, [courseId, `${code}${tag}`, max, status]);
  return rows[0].id;
}
const student = (phone, name = 'Học Viên Thử') => ({ fullName: name, phone, email: 'thu@example.com' });
const cleanup = async (classIds, phones) => {
  await pool.query('DELETE FROM registrations WHERE class_id = ANY($1::int[])', [classIds]);
  await pool.query('DELETE FROM classes WHERE id = ANY($1::int[])', [classIds]);
  await pool.query('DELETE FROM students WHERE phone = ANY($1::text[])', [phones]);
};

test('API-31: thứ tự điều kiện, phương án thay thế, khách bị bỏ qua studentPhone', { skip }, async () => {
  const app = createApp();
  const staff = await tokenOf(app, 'staff@trungtam.local', 'Staff@123');
  const phone = newPhone();
  const full = await makeClass('F', { max: 1 });
  const alt = await makeClass('A', { max: 4 });
  const closed = await makeClass('C', { status: 'CLOSED' });
  try {
    const check = (body, who) => { const r = request(app).post(`${api}/registrations/check-eligibility`); return (who ? r.set(auth(who)) : r).send(body); };
    assert.equal((await check({ classId: 999999 })).status, 404);
    assert.equal((await check({ classId: 999999 })).body.error.code, 'CLASS_NOT_FOUND');
    assert.equal((await check({ classId: 'x' })).status, 400);

    const notOpen = await check({ classId: closed });
    assert.equal(notOpen.status, 200);
    assert.deepEqual(notOpen.body, { eligible: false, reasonCode: 'CLASS_NOT_OPEN' });

    const ok = await check({ classId: full });
    assert.equal(ok.status, 200);
    assert.deepEqual(ok.body, { eligible: true, availableSeats: 1, holdHours: 48 });

    // chiếm chỗ cuối bằng NV
    assert.equal((await request(app).post(`${api}/registrations`).set(auth(staff)).send({ classId: full, student: student(phone) })).status, 201);
    const isFull = await check({ classId: full });
    assert.equal(isFull.status, 200);
    assert.equal(isFull.body.eligible, false);
    assert.equal(isFull.body.reasonCode, 'CLASS_FULL');
    assert.ok(isFull.body.alternatives.length <= 3);
    assert.ok(isFull.body.alternatives.some((a) => a.id === alt && a.availableSeats === 4));
    assert.ok(isFull.body.alternatives.every((a) => a.id !== full));

    // trùng: chỉ NV có studentPhone mới thấy; khách thì bị bỏ qua (BR-10)
    await request(app).post(`${api}/registrations`).set(auth(staff)).send({ classId: alt, student: student(phone) });
    const dupStaff = await check({ classId: alt, studentPhone: `+84${phone.slice(1)}` }, staff);
    assert.deepEqual(dupStaff.body, { eligible: false, reasonCode: 'DUPLICATE_REGISTRATION' });
    const dupGuest = await check({ classId: alt, studentPhone: phone });
    assert.equal(dupGuest.body.eligible, true);
    assert.equal((await check({ classId: alt, studentPhone: '123' }, staff)).status, 400);
  } finally {
    await cleanup([full, alt, closed], [phone]);
  }
});

test('API-35: tạo phiếu HOLD, không ghi đè hồ sơ, hạn theo hold_hours, các vi phạm trả 409', { skip }, async () => {
  const app = createApp();
  const staff = await tokenOf(app, 'staff@trungtam.local', 'Staff@123');
  const phone = newPhone();
  const p2 = newPhone();
  const p3 = newPhone();
  const cls = await makeClass('S', { max: 2 });
  const closed = await makeClass('X', { status: 'CLOSED' });
  const post = (b) => request(app).post(`${api}/registrations`).set(auth(staff)).send(b);
  try {
    assert.equal((await request(app).post(`${api}/registrations`).send({})).status, 401);
    assert.equal((await post({ classId: cls, student: student('123') })).status, 422);
    assert.equal((await post({ classId: cls, student: { ...student(phone), email: 'sai' } })).status, 400);
    assert.equal((await post({ classId: 999999, student: student(phone) })).body.error.code, 'CLASS_NOT_FOUND');
    assert.equal((await post({ classId: closed, student: student(phone) })).body.error.code, 'CLASS_NOT_OPEN');

    // học viên có sẵn hồ sơ: không bị ghi đè
    const { rows: [old] } = await pool.query("INSERT INTO students (full_name, phone, email) VALUES ('Tên Cũ', $1, 'cu@example.com') RETURNING id", [phone]);
    const r = await post({ classId: cls, student: student(`+84${phone.slice(1)}`, 'Tên Mới') });
    assert.equal(r.status, 201);
    assert.equal(r.body.status, 'HOLD');
    assert.equal(r.body.source, 'STAFF');
    assert.equal(r.body.studentId, old.id);
    assert.equal(r.body.contactFullName, 'Tên Mới');
    assert.match(r.body.code, /^GC-\d{6}-[A-Z0-9]{4}$/);
    const hours = (new Date(r.body.expiresAt) - new Date(r.body.holdAt)) / 3600000;
    assert.ok(Math.abs(hours - 48) < 0.01, `hạn ${hours} giờ`);
    const prof = (await pool.query('SELECT full_name, email FROM students WHERE id = $1', [old.id])).rows[0];
    assert.deepEqual(prof, { full_name: 'Tên Cũ', email: 'cu@example.com' });

    assert.equal((await post({ classId: cls, student: student(phone) })).body.error.code, 'DUPLICATE_REGISTRATION');
    // học viên mới được tạo; lớp đầy thì CLASS_FULL
    assert.equal((await post({ classId: cls, student: student(p2) })).status, 201);
    assert.equal((await pool.query('SELECT count(*) AS n FROM students WHERE phone = $1', [p2])).rows[0].n, 1);
    const full = await post({ classId: cls, student: student(p3) });
    assert.equal(full.status, 409);
    assert.equal(full.body.error.code, 'CLASS_FULL');
    assert.equal((await pool.query('SELECT count(*) AS n FROM students WHERE phone = $1', [p3])).rows[0].n, 0); // giao dịch hoàn tác
  } finally {
    await cleanup([cls, closed], [phone, p2, p3]);
  }
});

test('NFR-08: nhiều yêu cầu đồng thời vào chỗ cuối, chỉ một thành công', { skip }, async () => {
  const app = createApp();
  const staff = await tokenOf(app, 'staff@trungtam.local', 'Staff@123');
  const cls = await makeClass('R', { max: 1 });
  const phones = Array.from({ length: 6 }, newPhone);
  try {
    const results = await Promise.all(phones.map((p) =>
      request(app).post(`${api}/registrations`).set(auth(staff)).send({ classId: cls, student: student(p) })));
    const codes = results.map((r) => r.status).sort();
    assert.deepEqual(codes, [201, 409, 409, 409, 409, 409]);
    assert.ok(results.filter((r) => r.status === 409).every((r) => r.body.error.code === 'CLASS_FULL'));
    assert.equal((await pool.query("SELECT count(*) AS n FROM registrations WHERE class_id = $1 AND status = 'HOLD'", [cls])).rows[0].n, 1);

    // cùng một SĐT gửi đồng thời vào lớp còn nhiều chỗ: chỉ một phiếu
    const cls2 = await makeClass('R2', { max: 5 });
    const same = newPhone();
    phones.push(same);
    try {
      const rs = await Promise.all([1, 2, 3].map(() =>
        request(app).post(`${api}/registrations`).set(auth(staff)).send({ classId: cls2, student: student(same) })));
      assert.deepEqual(rs.map((r) => r.status).sort(), [201, 409, 409]);
    } finally {
      await cleanup([cls2], []);
    }
  } finally {
    await cleanup([cls], phones);
  }
});

test('API-33/34/36/37: danh sách, chi tiết, xác nhận, hủy, HOLD quá hạn hiển thị EXPIRED', { skip }, async () => {
  const app = createApp();
  const staff = await tokenOf(app, 'staff@trungtam.local', 'Staff@123');
  const cls = await makeClass('L', { max: 10 });
  const phones = [newPhone(), newPhone(), newPhone(), newPhone()];
  const mk = async (p, sql = '') => {
    const { rows: [s] } = await pool.query("INSERT INTO students (full_name, phone) VALUES ('HV', $1) RETURNING id", [p]);
    const { rows: [r] } = await pool.query(
      `INSERT INTO registrations (code, student_id, class_id, source, status, contact_full_name, contact_email, hold_at, expires_at)
       VALUES ($1, $2, $3, 'STAFF', 'HOLD', 'HV', 'hv@x.vn', ${sql || "now(), now() + interval '1 day'"}) RETURNING id, code`, [`GC-261201-${Math.random().toString(36).slice(2, 6).toUpperCase()}`, s.id, cls]);
    return r;
  };
  try {
    const live = await mk(phones[0]);
    const overdue = await mk(phones[1], "now() - interval '2 hours', now() - interval '1 hour'");
    const toCancel = await mk(phones[2]);

    // API-33: lọc theo trạng thái hiển thị
    const list = (q) => request(app).get(`${api}/registrations?classId=${cls}${q}`).set(auth(staff));
    assert.deepEqual((await list('&status=HOLD')).body.items.map((r) => r.id).sort(), [live.id, toCancel.id].sort());
    assert.deepEqual((await list('&status=EXPIRED')).body.items.map((r) => r.id), [overdue.id]);
    assert.equal((await list('&limit=1')).body.meta.limit, 1);
    assert.equal((await list('&status=XYZ')).status, 400);
    assert.equal((await list('&source=BOT')).status, 400);

    // API-34
    const d = await request(app).get(`${api}/registrations/${overdue.id}`).set(auth(staff));
    assert.equal(d.status, 200);
    assert.equal(d.body.status, 'EXPIRED');
    assert.equal(d.body.classCode, `L${tag}`);
    assert.equal((await request(app).get(`${api}/registrations/999999`).set(auth(staff))).status, 404);
    assert.equal((await request(app).get(`${api}/registrations/abc`).set(auth(staff))).status, 400);

    // API-36
    const post = (id, act, body) => request(app).post(`${api}/registrations/${id}/${act}`).set(auth(staff)).send(body);
    const exp = await post(overdue.id, 'confirm', {});
    assert.equal(exp.status, 409);
    assert.equal(exp.body.error.code, 'REGISTRATION_EXPIRED');
    const ok = await post(live.id, 'confirm', { note: 'Đã nhận hồ sơ' });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.status, 'CONFIRMED');
    assert.equal(ok.body.note, 'Đã nhận hồ sơ');
    assert.ok(ok.body.confirmedAt && ok.body.confirmedBy);
    assert.equal((await post(live.id, 'confirm', {})).body.error.code, 'INVALID_STATUS_TRANSITION');
    assert.equal((await post(live.id, 'cancel', { reason: 'x' })).body.error.code, 'INVALID_STATUS_TRANSITION');
    assert.equal((await post(999999, 'confirm', {})).status, 404);
    // job đã đổi sang EXPIRED thì vẫn báo quá hạn
    await pool.query("UPDATE registrations SET status = 'EXPIRED' WHERE id = $1", [overdue.id]);
    assert.equal((await post(overdue.id, 'confirm', {})).body.error.code, 'REGISTRATION_EXPIRED');

    // API-37
    assert.equal((await post(toCancel.id, 'cancel', {})).status, 400); // thiếu lý do
    assert.equal((await post(toCancel.id, 'cancel', { reason: '  ' })).status, 400);
    const c = await post(toCancel.id, 'cancel', { reason: 'Học viên đổi lịch' });
    assert.equal(c.status, 200);
    assert.equal(c.body.status, 'CANCELLED');
    assert.equal(c.body.cancelReason, 'Học viên đổi lịch');
    assert.ok(c.body.cancelledAt);
    assert.equal((await post(toCancel.id, 'cancel', { reason: 'lại' })).body.error.code, 'INVALID_STATUS_TRANSITION');
    // chỗ được trả lại sau khi hủy
    const seats = await request(app).get(`${api}/classes/${cls}`).set(auth(staff));
    assert.equal(seats.body.occupiedSeats, 1); // chỉ phiếu CONFIRMED còn chiếm chỗ
  } finally {
    await cleanup([cls], phones);
  }
});

test('API-32: tra cứu công khai, che SĐT, cùng một lỗi khi sai, chặn sau số lần sai', { skip }, async () => {
  const app = createApp();
  const cls = await makeClass('Q', { max: 5 });
  const phone = newPhone();
  const { rows: [s] } = await pool.query("INSERT INTO students (full_name, phone) VALUES ('HV', $1) RETURNING id", [phone]);
  const code = `GC-261201-${tag}`;
  await pool.query(
    `INSERT INTO registrations (code, student_id, class_id, source, status, contact_full_name, contact_email, hold_at, expires_at)
     VALUES ($1, $2, $3, 'STAFF', 'HOLD', 'HV', 'hv@x.vn', now(), now() + interval '1 day')`, [code, s.id, cls]);
  const lookup = (b) => request(app).post(`${api}/public/registrations/lookup`).send(b);
  try {
    lookupLimiter.reset();
    const ok = await lookup({ code, phone });
    assert.equal(ok.status, 200);
    assert.deepEqual(Object.keys(ok.body).sort(), ['className', 'code', 'expiresAt', 'maskedPhone', 'status']);
    assert.equal(ok.body.maskedPhone, `${phone.slice(0, 4)}***${phone.slice(-3)}`);
    assert.equal(ok.body.className, `Q${tag}`);
    assert.equal(ok.body.status, 'HOLD');
    assert.ok(!JSON.stringify(ok.body).includes(phone));
    assert.equal((await lookup({ code, phone: `+84${phone.slice(1)}` })).status, 200); // SĐT dạng +84

    const wrongCode = await lookup({ code: 'GC-261201-ZZZZ', phone });
    const wrongPhone = await lookup({ code, phone: '0900000000' });
    assert.equal(wrongCode.status, 403);
    assert.equal(wrongCode.body.error.code, 'AUTH_FAILED');
    assert.deepEqual(wrongCode.body, wrongPhone.body); // cùng một lỗi, không lộ cái nào sai
    assert.equal((await lookup({ code, phone: '123' })).status, 400); // sai định dạng: 400, không tính lần sai
    assert.equal((await lookup({ code, phone: '0900000001' })).status, 403); // lần sai thứ 3
    const blocked = await lookup({ code, phone }); // đúng nhưng đã sai 3 lần
    assert.equal(blocked.status, 429);
    assert.equal(blocked.body.error.code, 'TOO_MANY_ATTEMPTS');

    lookupLimiter.reset();
    await pool.query("UPDATE registrations SET hold_at = now() - interval '2 hours', expires_at = now() - interval '1 hour' WHERE code = $1", [code]);
    assert.equal((await lookup({ code, phone })).body.status, 'EXPIRED'); // HOLD quá hạn hiển thị EXPIRED
  } finally {
    lookupLimiter.reset();
    await cleanup([cls], [phone]);
  }
});

// Nằm ở file này vì API-31 và API-35 bên trên đọc hold_hours; các test trong cùng một file chạy lần lượt.
test('API-45: đổi hold_hours chỉ áp dụng cho phiếu tạo mới', { skip }, async () => {
  const app = createApp();
  const admin = await tokenOf(app, 'admin@trungtam.local', 'Admin@123');
  const cls = await makeClass('H');
  const phones = [newPhone(), newPhone(), newPhone()];
  const put = (value) => request(app).put(`${api}/settings/hold_hours`).set(auth(admin)).send({ value });
  const hold = async (phone) => {
    const r = await request(app).post(`${api}/registrations`).set(auth(admin)).send({ classId: cls, student: student(phone) });
    assert.equal(r.status, 201);
    return r.body;
  };
  const hours = (r) => Math.round((new Date(r.expiresAt) - new Date(r.holdAt)) / 3600000);
  const { rows: [{ value: original }] } = await pool.query("SELECT value FROM system_settings WHERE key = 'hold_hours'");
  try {
    const old = await hold(phones[0]);
    const max = await put('168');
    assert.equal(max.status, 200);
    assert.equal(max.body.key, 'hold_hours');
    assert.equal(max.body.value, '168');
    assert.equal(hours(await hold(phones[1])), 168);
    assert.equal((await put('1')).status, 200);
    assert.equal(hours(await hold(phones[2])), 1);
    const again = await request(app).get(`${api}/registrations/${old.id}`).set(auth(admin));
    assert.equal(again.body.expiresAt, old.expiresAt); // phiếu cũ giữ nguyên hạn
  } finally {
    await pool.query("UPDATE system_settings SET value = $1 WHERE key = 'hold_hours'", [original]);
    await cleanup([cls], phones);
  }
});
