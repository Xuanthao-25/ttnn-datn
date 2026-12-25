import { query } from '../../db/pool.js';

const run = (client, text, params) => (client ?? { query }).query(text, params);

const COLS = `c.id, c.program_id, c.level_id, c.code, c.name, c.tuition_fee, c.total_sessions,
              c.session_minutes, c.description, c.is_active`;

export async function list({ languageId, levelId, isActive, programType, limit, offset }) {
  const where = `FROM courses c JOIN programs p ON p.id = c.program_id
    WHERE ($1::int IS NULL OR p.language_id = $1)
      AND ($2::int IS NULL OR c.level_id = $2)
      AND ($3::boolean IS NULL OR c.is_active = $3)
      AND ($4::text IS NULL OR p.type = $4)`;
  const params = [languageId ?? null, levelId ?? null, isActive ?? null, programType ?? null];
  const [items, total] = await Promise.all([
    query(`SELECT ${COLS} ${where} ORDER BY c.id LIMIT $5 OFFSET $6`, [...params, limit, offset]),
    query(`SELECT count(*) AS n ${where}`, params),
  ]);
  return { rows: items.rows, total: total.rows[0].n };
}

export const findById = async (id, client) =>
  (await run(client, `SELECT ${COLS} FROM courses c WHERE c.id = $1`, [id])).rows[0] ?? null;

export const lockById = async (id, client) =>
  (await run(client, `SELECT ${COLS} FROM courses c WHERE c.id = $1 FOR UPDATE`, [id])).rows[0] ?? null;

/** Khóa chia sẻ dòng chương trình/trình độ để không bị đổi ngôn ngữ giữa lúc kiểm tra và ghi. */
export const shareLockProgramLanguage = async (id, client) =>
  (await run(client, 'SELECT language_id FROM programs WHERE id = $1 FOR SHARE', [id])).rows[0]?.language_id ?? null;

export const shareLockLevelLanguage = async (id, client) =>
  (await run(client, 'SELECT language_id FROM levels WHERE id = $1 FOR SHARE', [id])).rows[0]?.language_id ?? null;

export const hasClasses = async (courseId, client) =>
  (await run(client, 'SELECT 1 FROM classes WHERE course_id = $1 LIMIT 1', [courseId])).rowCount > 0;

export const insert = async (c, client) =>
  (await run(client, `INSERT INTO courses (program_id, level_id, code, name, tuition_fee, total_sessions, session_minutes, description, is_active)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     RETURNING id, program_id, level_id, code, name, tuition_fee, total_sessions, session_minutes, description, is_active`,
  [c.programId, c.levelId, c.code, c.name, c.tuitionFee, c.totalSessions, c.sessionMinutes, c.description, c.isActive])).rows[0];

export const update = async (id, c, client) =>
  (await run(client, `UPDATE courses SET program_id=$2, level_id=$3, code=$4, name=$5, tuition_fee=$6, total_sessions=$7,
       session_minutes=$8, description=$9, is_active=$10 WHERE id=$1
     RETURNING id, program_id, level_id, code, name, tuition_fee, total_sessions, session_minutes, description, is_active`,
  [id, c.programId, c.levelId, c.code, c.name, c.tuitionFee, c.totalSessions, c.sessionMinutes, c.description, c.isActive])).rows[0];
