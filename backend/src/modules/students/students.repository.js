import { REGISTRATION_STATUS_SQL } from '../../common/registrationStatus.js';
import { query } from '../../db/pool.js';

const COLS = 'id, declared_level_id, full_name, phone, email, goal, availability_note, created_at';

/** Escape ký tự đặc biệt của LIKE để % và _ trong từ khóa được hiểu là ký tự thường. */
export const escapeLike = (s) => s.replace(/[\\%_]/g, '\\$&');

export async function list({ nameTerm, phoneTerm, limit, offset }) {
  const hasQ = nameTerm !== null;
  const name = hasQ ? `%${escapeLike(nameTerm)}%` : null;
  const phone = hasQ ? `%${escapeLike(phoneTerm)}%` : null;
  const where = `FROM students WHERE ($1::text IS NULL OR full_name ILIKE $1 ESCAPE '\\' OR phone LIKE $2 ESCAPE '\\')`;
  const [items, total] = await Promise.all([
    query(`SELECT ${COLS} ${where} ORDER BY id DESC LIMIT $3 OFFSET $4`, [name, phone, limit, offset]),
    query(`SELECT count(*) AS n ${where}`, [name, phone]),
  ]);
  return { rows: items.rows, total: total.rows[0].n };
}

export const findById = async (id) =>
  (await query(`SELECT ${COLS} FROM students WHERE id = $1`, [id])).rows[0] ?? null;

export const lockById = async (id, client) =>
  (await client.query(`SELECT ${COLS} FROM students WHERE id = $1 FOR UPDATE`, [id])).rows[0] ?? null;

export const insert = async (s) =>
  (await query(`INSERT INTO students (full_name, phone, email, declared_level_id, goal, availability_note)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING ${COLS}`,
  [s.fullName, s.phone, s.email, s.declaredLevelId, s.goal, s.availabilityNote])).rows[0];

export const update = async (id, s, client) =>
  (await client.query(`UPDATE students SET full_name=$2, phone=$3, email=$4, declared_level_id=$5, goal=$6, availability_note=$7
     WHERE id=$1 RETURNING ${COLS}`,
  [id, s.fullName, s.phone, s.email, s.declaredLevelId, s.goal, s.availabilityNote])).rows[0];

export const listRegistrations = async (studentId) =>
  (await query(`SELECT r.id, r.code, r.student_id, r.class_id, c.code AS class_code, r.source, ${REGISTRATION_STATUS_SQL} AS status,
       r.contact_full_name, r.contact_email, r.hold_at, r.expires_at, r.confirmed_at, r.confirmed_by,
       r.cancelled_at, r.cancel_reason, r.conversation_id, r.note
     FROM registrations r JOIN classes c ON c.id = r.class_id
     WHERE r.student_id = $1 ORDER BY r.hold_at DESC, r.id DESC`, [studentId])).rows;
