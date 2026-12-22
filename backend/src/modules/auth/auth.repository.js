import { query } from '../../db/pool.js';

const COLS = 'id, email, password_hash, full_name, role, is_active, created_at';

export async function findByEmail(email) {
  const { rows } = await query(`SELECT ${COLS} FROM accounts WHERE lower(email) = lower($1)`, [email]);
  return rows[0] ?? null;
}

export async function findById(id) {
  const { rows } = await query(`SELECT ${COLS} FROM accounts WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

export async function updatePasswordHash(id, hash) {
  await query('UPDATE accounts SET password_hash = $2 WHERE id = $1', [id, hash]);
}
