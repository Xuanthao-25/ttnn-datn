import { query } from '../../db/pool.js';

const COLS = 'key, value, description';

export const list = async () => (await query(`SELECT ${COLS} FROM system_settings ORDER BY key`)).rows;

export const updateValue = async (key, value) =>
  (await query(`UPDATE system_settings SET value = $2 WHERE key = $1 RETURNING ${COLS}`, [key, value])).rows[0] ?? null;
