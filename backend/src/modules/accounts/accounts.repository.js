import { query } from '../../db/pool.js';

const run = (client, text, params) => (client ?? { query }).query(text, params);

// Không bao giờ chọn password_hash ở đây: danh sách và chi tiết không được trả băm mật khẩu.
const COLS = 'id, email, full_name, role, is_active, created_at';

export async function list({ role, isActive, limit, offset }) {
  const where = 'FROM accounts WHERE ($1::text IS NULL OR role = $1) AND ($2::boolean IS NULL OR is_active = $2)';
  const params = [role ?? null, isActive ?? null];
  const [items, total] = await Promise.all([
    query(`SELECT ${COLS} ${where} ORDER BY id LIMIT $3 OFFSET $4`, [...params, limit, offset]),
    query(`SELECT count(*) AS n ${where}`, params),
  ]);
  return { rows: items.rows, total: total.rows[0].n };
}

export const insert = async ({ email, passwordHash, fullName, role }, client) =>
  (await run(client, `INSERT INTO accounts (email, password_hash, full_name, role) VALUES ($1,$2,$3,$4) RETURNING ${COLS}`,
    [email, passwordHash, fullName, role])).rows[0];

/** Khóa mọi QTV đang hoạt động, để hai yêu cầu đồng thời không cùng hạ quyền hoặc khóa hai QTV cuối cùng. */
export const lockActiveAdminIds = async (client) =>
  (await run(client, "SELECT id FROM accounts WHERE role = 'ADMIN' AND is_active ORDER BY id FOR UPDATE")).rows.map((r) => r.id);

export const lockById = async (id, client) =>
  (await run(client, `SELECT ${COLS} FROM accounts WHERE id = $1 FOR UPDATE`, [id])).rows[0] ?? null;

export const update = async (id, { fullName, role, isActive }, client) =>
  (await run(client, `UPDATE accounts SET full_name=$2, role=$3, is_active=$4 WHERE id=$1 RETURNING ${COLS}`,
    [id, fullName, role, isActive])).rows[0];
