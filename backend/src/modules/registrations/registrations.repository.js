import { query } from '../../db/pool.js';

const run = (client, text, params) => (client ?? { query }).query(text, params);

// Trạng thái hiển thị: HOLD đã quá hạn thì coi là EXPIRED dù job chưa chạy (BR-09). Không ghi vào CSDL.
const STATUS = `CASE WHEN r.status = 'HOLD' AND r.expires_at <= now() THEN 'EXPIRED' ELSE r.status END`;

const REG_COLS = `r.id, r.code, r.student_id, r.class_id, c.code AS class_code, r.source, ${STATUS} AS status,
  r.contact_full_name, r.contact_email, r.hold_at, r.expires_at, r.confirmed_at, r.confirmed_by,
  r.cancelled_at, r.cancel_reason, r.conversation_id, r.note`;
const REG_FROM = 'FROM registrations r JOIN classes c ON c.id = r.class_id';

// ---------- cấu hình ----------
export async function holdHours(client) {
  const row = (await run(client, "SELECT value FROM system_settings WHERE key = 'hold_hours'")).rows[0];
  const n = Number(row?.value);
  return Number.isInteger(n) && n >= 1 && n <= 168 ? n : 48; // mặc định 48 giờ (BR-06)
}

// ---------- lớp và chỗ ----------
const CLASS_COLS = 'c.id, c.course_id, c.status, co.is_active AS course_active';

export const findClass = async (id, client) =>
  (await run(client, `SELECT ${CLASS_COLS} FROM classes c JOIN courses co ON co.id = c.course_id WHERE c.id = $1`, [id])).rows[0] ?? null;

/** Khóa dòng lớp: mọi yêu cầu giữ chỗ cùng lớp phải xếp hàng, nên hai yêu cầu không thể cùng lấy chỗ cuối (NFR-08). */
export const lockClass = async (id, client) =>
  (await run(client, `SELECT ${CLASS_COLS} FROM classes c JOIN courses co ON co.id = c.course_id WHERE c.id = $1 FOR UPDATE OF c`, [id])).rows[0] ?? null;

export const availableSeats = async (classId, client) =>
  (await run(client, 'SELECT available_seats FROM v_class_seats WHERE class_id = $1', [classId])).rows[0].available_seats;

/** Tối đa 3 lớp khác cùng khóa, đang OPEN và còn chỗ. */
export const alternatives = async (courseId, excludeClassId) =>
  (await query(`SELECT c.id, c.code, s.available_seats FROM classes c
     JOIN v_class_seats s ON s.class_id = c.id JOIN courses co ON co.id = c.course_id
     WHERE c.course_id = $1 AND c.id <> $2 AND c.status = 'OPEN' AND co.is_active AND s.available_seats > 0
     ORDER BY c.start_date, c.id LIMIT 3`, [courseId, excludeClassId])).rows;

// ---------- học viên ----------
export const findStudentIdByPhone = async (phone, client) =>
  (await run(client, 'SELECT id FROM students WHERE phone = $1', [phone])).rows[0]?.id ?? null;

/** Tìm hoặc tạo theo SĐT. Không ghi đè hồ sơ đã có; ON CONFLICT để hai yêu cầu đồng thời cùng SĐT mới không lỗi. */
export async function findOrCreateStudent({ phone, fullName, email }, client) {
  const created = await run(client, `INSERT INTO students (full_name, phone, email) VALUES ($1, $2, $3)
     ON CONFLICT (phone) DO NOTHING RETURNING id`, [fullName, phone, email]);
  if (created.rows[0]) return created.rows[0].id;
  return findStudentIdByPhone(phone, client);
}

/** Học viên đã có phiếu CONFIRMED hoặc HOLD còn hạn ở lớp này chưa. */
export async function hasActiveRegistration(studentId, classId, client) {
  const { rowCount } = await run(client, `SELECT 1 FROM registrations
     WHERE student_id = $1 AND class_id = $2 AND (status = 'CONFIRMED' OR (status = 'HOLD' AND expires_at > now()))`,
  [studentId, classId]);
  return rowCount > 0;
}

// ---------- phiếu ----------
/** Chèn phiếu HOLD; trùng mã thì trả null để nơi gọi sinh mã khác. */
export async function insertHold({ code, studentId, classId, fullName, email, hours }, client) {
  const { rows } = await run(client, `INSERT INTO registrations
       (code, student_id, class_id, source, status, contact_full_name, contact_email, hold_at, expires_at)
     VALUES ($1, $2, $3, 'STAFF', 'HOLD', $4, $5, now(), now() + make_interval(hours => $6))
     ON CONFLICT (code) DO NOTHING RETURNING id`, [code, studentId, classId, fullName, email, hours]);
  return rows[0]?.id ?? null;
}

export const findRegistration = async (id, client) =>
  (await run(client, `SELECT ${REG_COLS} ${REG_FROM} WHERE r.id = $1`, [id])).rows[0] ?? null;

/** Khóa dòng phiếu trước khi đổi trạng thái (API-36, 37). */
export const lockRegistration = async (id, client) =>
  (await run(client, 'SELECT id, status, expires_at <= now() AS overdue FROM registrations WHERE id = $1 FOR UPDATE', [id])).rows[0] ?? null;

export const markConfirmed = (id, accountId, note, client) =>
  run(client, `UPDATE registrations SET status = 'CONFIRMED', confirmed_at = now(), confirmed_by = $2, note = $3 WHERE id = $1`,
    [id, accountId, note]);

export const markCancelled = (id, accountId, reason, client) =>
  run(client, `UPDATE registrations SET status = 'CANCELLED', cancelled_at = now(), cancelled_by = $2, cancel_reason = $3 WHERE id = $1`,
    [id, accountId, reason]);

export async function list({ status, classId, source, limit, offset }) {
  const where = `${REG_FROM} WHERE ($1::text IS NULL OR (${STATUS}) = $1) AND ($2::int IS NULL OR r.class_id = $2)
    AND ($3::text IS NULL OR r.source = $3)`;
  const params = [status ?? null, classId ?? null, source ?? null];
  const [items, total] = await Promise.all([
    query(`SELECT ${REG_COLS} ${where} ORDER BY r.hold_at DESC, r.id DESC LIMIT $4 OFFSET $5`, [...params, limit, offset]),
    query(`SELECT count(*) AS n ${where}`, params),
  ]);
  return { rows: items.rows, total: total.rows[0].n };
}

/** Tra cứu công khai (API-32): phiếu kèm SĐT học viên để đối chiếu. */
export const findForLookup = async (code) =>
  (await query(`SELECT r.code, ${STATUS} AS status, r.expires_at, c.code AS class_code, s.phone
     FROM registrations r JOIN classes c ON c.id = r.class_id JOIN students s ON s.id = r.student_id
     WHERE r.code = $1`, [code])).rows[0] ?? null;
