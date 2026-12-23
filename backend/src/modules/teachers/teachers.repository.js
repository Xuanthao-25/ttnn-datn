import { query } from '../../db/pool.js';

const run = (client, text, params) => (client ?? { query }).query(text, params);

const COLS = `t.id, t.full_name, t.phone, t.email, t.bio, t.is_active,
  ARRAY(SELECT tl.language_id FROM teacher_languages tl WHERE tl.teacher_id = t.id ORDER BY tl.language_id) AS language_ids`;

export async function list({ languageId, limit, offset }) {
  const where = `FROM teachers t WHERE ($1::int IS NULL OR EXISTS
    (SELECT 1 FROM teacher_languages x WHERE x.teacher_id = t.id AND x.language_id = $1))`;
  const lang = languageId ?? null;
  const [items, total] = await Promise.all([
    query(`SELECT ${COLS} ${where} ORDER BY t.id LIMIT $2 OFFSET $3`, [lang, limit, offset]),
    query(`SELECT count(*) AS n ${where}`, [lang]),
  ]);
  return { rows: items.rows, total: total.rows[0].n };
}

export const findById = async (id, client) =>
  (await run(client, `SELECT ${COLS} FROM teachers t WHERE t.id = $1`, [id])).rows[0] ?? null;

/** Khóa dòng giáo viên (dùng chung cho kiểm tra trùng lịch ở các giai đoạn sau). */
export const lockById = async (id, client) =>
  (await run(client, 'SELECT id FROM teachers WHERE id = $1 FOR UPDATE', [id])).rows[0] ?? null;

/** Ngôn ngữ của các lớp chưa CLOSED mà giáo viên đang được phân công. */
export const languagesInUse = async (teacherId, client) =>
  (await run(client, `SELECT DISTINCT p.language_id FROM classes c
     JOIN courses co ON co.id = c.course_id JOIN programs p ON p.id = co.program_id
     WHERE c.teacher_id = $1 AND c.status <> 'CLOSED'`, [teacherId])).rows.map((r) => r.language_id);

export const countLanguages = async (ids, client) =>
  (await run(client, 'SELECT count(*) AS n FROM languages WHERE id = ANY($1::int[])', [ids])).rows[0].n;

export const insert = async (t, client) =>
  (await run(client, `INSERT INTO teachers (full_name, phone, email, bio, is_active) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
    [t.fullName, t.phone, t.email, t.bio, t.isActive])).rows[0].id;

export const update = (id, t, client) =>
  run(client, 'UPDATE teachers SET full_name=$2, phone=$3, email=$4, bio=$5, is_active=$6 WHERE id=$1',
    [id, t.fullName, t.phone, t.email, t.bio, t.isActive]);

export const replaceLanguages = async (id, languageIds, client) => {
  await run(client, 'DELETE FROM teacher_languages WHERE teacher_id = $1', [id]);
  await run(client, 'INSERT INTO teacher_languages (teacher_id, language_id) SELECT $1, unnest($2::int[])', [id, languageIds]);
};
