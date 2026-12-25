import { query } from '../../db/pool.js';

// Chỉ lấy tên giáo viên, không SELECT SĐT và email
const COLS = `c.id, c.code, co.name AS course_name, t.full_name AS teacher_name, c.mode, c.campus, c.start_date,
  co.tuition_fee, s.available_seats`;
const FROM = `FROM classes c
  JOIN courses co ON co.id = c.course_id
  JOIN v_class_seats s ON s.class_id = c.id
  LEFT JOIN teachers t ON t.id = c.teacher_id`;
/** Điều kiện hiển thị công khai, dùng chung cho API-29 và API-30. */
const VISIBLE = "c.status = 'OPEN' AND co.is_active";

export async function listClasses({ courseId, weekday, mode, limit, offset }) {
  const where = `WHERE ${VISIBLE}
    AND ($1::int IS NULL OR c.course_id = $1)
    AND ($2::int IS NULL OR EXISTS (SELECT 1 FROM class_schedules cs WHERE cs.class_id = c.id AND cs.weekday = $2))
    AND ($3::text IS NULL OR c.mode = $3)`;
  const params = [courseId ?? null, weekday ?? null, mode ?? null];
  const [items, total] = await Promise.all([
    query(`SELECT ${COLS} ${FROM} ${where} ORDER BY c.id LIMIT $4 OFFSET $5`, [...params, limit, offset]),
    query(`SELECT count(*) AS n FROM classes c JOIN courses co ON co.id = c.course_id ${where}`, params),
  ]);
  return { rows: items.rows, total: total.rows[0].n };
}

export const findClass = async (id) =>
  (await query(`SELECT ${COLS} ${FROM} WHERE c.id = $1 AND ${VISIBLE}`, [id])).rows[0] ?? null;
