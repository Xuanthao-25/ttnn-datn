import { REGISTRATION_STATUS_SQL } from '../../common/registrationStatus.js';
import { query } from '../../db/pool.js';

const run = (client, text, params) => (client ?? { query }).query(text, params);

const COLS = `c.id, c.course_id, c.teacher_id, c.code, c.mode, c.campus, c.start_date, c.max_students, c.status,
  s.occupied_seats, s.available_seats`;
const FROM = 'FROM classes c JOIN v_class_seats s ON s.class_id = c.id';

export async function list({ courseId, status, limit, offset }) {
  const where = 'WHERE ($1::int IS NULL OR c.course_id = $1) AND ($2::text IS NULL OR c.status = $2)';
  const params = [courseId ?? null, status ?? null];
  const [items, total] = await Promise.all([
    query(`SELECT ${COLS} ${FROM} ${where} ORDER BY c.id LIMIT $3 OFFSET $4`, [...params, limit, offset]),
    query(`SELECT count(*) AS n FROM classes c ${where}`, params),
  ]);
  return { rows: items.rows, total: total.rows[0].n };
}

export const findById = async (id, client) =>
  (await run(client, `SELECT ${COLS} ${FROM} WHERE c.id = $1`, [id])).rows[0] ?? null;

/** Lịch học của nhiều lớp, giờ dạng HH:mm. */
export const schedulesOf = async (classIds, client) =>
  (await run(client, `SELECT class_id, weekday, to_char(start_time, 'HH24:MI') AS start_time, to_char(end_time, 'HH24:MI') AS end_time
     FROM class_schedules WHERE class_id = ANY($1::int[]) ORDER BY class_id, weekday, start_time`, [classIds])).rows;

/** Khóa dòng giáo viên rồi trả thông tin cần để kiểm tra. */
export const lockTeacher = async (id, client) =>
  (await run(client, `SELECT id, is_active,
       ARRAY(SELECT language_id FROM teacher_languages WHERE teacher_id = t.id) AS language_ids
     FROM teachers t WHERE id = $1 FOR UPDATE`, [id])).rows[0] ?? null;

/**
 * Đọc khóa học và khóa chia sẻ dòng của nó, để API-13 không đổi ngôn ngữ hoặc số buổi giữa lúc kiểm tra và ghi lớp.
 * Thứ tự khóa chung: khóa học trước, giáo viên sau (tránh deadlock).
 */
export const lockCourseShared = async (id, client) =>
  (await run(client, `SELECT c.id, c.total_sessions, p.language_id
     FROM courses c JOIN programs p ON p.id = c.program_id WHERE c.id = $1 FOR SHARE OF c`, [id])).rows[0] ?? null;

/** Các lớp khác (không CLOSED) của giáo viên, kèm số buổi của khóa để tính ngày kết thúc. */
export const teacherActiveClasses = async (teacherId, excludeClassId, client) =>
  (await run(client, `SELECT c.id, c.code, c.start_date, co.total_sessions
     FROM classes c JOIN courses co ON co.id = c.course_id
     WHERE c.teacher_id = $1 AND c.status <> 'CLOSED' AND ($2::int IS NULL OR c.id <> $2)`,
  [teacherId, excludeClassId ?? null])).rows;

/** Các lớp chưa CLOSED, đã có giáo viên của một khóa (API-13). */
export const assignedOpenClassesOfCourse = async (courseId, client) =>
  (await run(client, `SELECT id, teacher_id, start_date FROM classes
     WHERE course_id = $1 AND status <> 'CLOSED' AND teacher_id IS NOT NULL ORDER BY id`, [courseId])).rows;

/** Khóa nhiều giáo viên theo thứ tự id để không deadlock. */
export const lockTeachers = (ids, client) =>
  run(client, 'SELECT id FROM teachers WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE', [ids]);

export const insert = async (c, client) =>
  (await run(client, `INSERT INTO classes (course_id, teacher_id, code, mode, campus, start_date, max_students, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'UPCOMING') RETURNING id`,
  [c.courseId, c.teacherId, c.code, c.mode, c.campus, c.startDate, c.maxStudents])).rows[0].id;

export const insertSchedules = (classId, schedules, client) =>
  run(client, `INSERT INTO class_schedules (class_id, weekday, start_time, end_time)
     SELECT $1, w, st, et FROM unnest($2::int[], $3::time[], $4::time[]) AS t(w, st, et)`,
  [classId, schedules.map((s) => s.weekday), schedules.map((s) => s.startTime), schedules.map((s) => s.endTime)]);

// ---------- Giai đoạn 5 ----------
/** Khóa dòng lớp để sửa; đăng ký chỗ (Giai đoạn 8) cũng khóa dòng này nên số chỗ đã chiếm không đổi giữa chừng. */
export const lockClass = async (id, client) =>
  (await run(client, `SELECT id, course_id, teacher_id, code, mode, campus, start_date, max_students, status
     FROM classes WHERE id = $1 FOR UPDATE`, [id])).rows[0] ?? null;

export const occupiedSeats = async (id, client) =>
  (await run(client, 'SELECT occupied_seats FROM v_class_seats WHERE class_id = $1', [id])).rows[0].occupied_seats;

export const updateClass = (id, c, client) =>
  run(client, `UPDATE classes SET course_id=$2, teacher_id=$3, code=$4, mode=$5, campus=$6, start_date=$7, max_students=$8
     WHERE id=$1`, [id, c.courseId, c.teacherId, c.code, c.mode, c.campus, c.startDate, c.maxStudents]);

export const updateStatus = (id, status, client) =>
  run(client, 'UPDATE classes SET status = $2 WHERE id = $1', [id, status]);

export const deleteSchedules = (classId, client) =>
  run(client, 'DELETE FROM class_schedules WHERE class_id = $1', [classId]);

export const classExists = async (id) =>
  (await query('SELECT 1 FROM classes WHERE id = $1', [id])).rowCount > 0;

export async function listRegistrations({ classId, status, limit, offset }) {
  const where = `FROM registrations r JOIN classes c ON c.id = r.class_id
    WHERE r.class_id = $1 AND ($2::text IS NULL OR (${REGISTRATION_STATUS_SQL}) = $2)`;
  const params = [classId, status ?? null];
  const [items, total] = await Promise.all([
    query(`SELECT r.id, r.code, r.student_id, r.class_id, c.code AS class_code, r.source, ${REGISTRATION_STATUS_SQL} AS status,
         r.contact_full_name, r.contact_email, r.hold_at, r.expires_at, r.confirmed_at, r.confirmed_by,
         r.cancelled_at, r.cancel_reason, r.conversation_id, r.note
       ${where} ORDER BY r.hold_at DESC, r.id DESC LIMIT $3 OFFSET $4`, [...params, limit, offset]),
    query(`SELECT count(*) AS n ${where}`, params),
  ]);
  return { rows: items.rows, total: total.rows[0].n };
}
