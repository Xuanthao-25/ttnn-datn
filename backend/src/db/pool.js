import pg from 'pg';
import { env } from '../config/env.js';

// NUMERIC (học phí) trả về dạng số thay vì chuỗi
pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));
// COUNT(...) trả BIGINT; số lượng nhỏ nên đổi sang Number
pg.types.setTypeParser(20, (v) => (v === null ? null : Number(v)));

// DATE trả nguyên chuỗi YYYY-MM-DD, không đổi sang Date (tránh lệch múi giờ, vd 2027-01-06 thành 2027-01-05T17:00:00.000Z)
pg.types.setTypeParser(1082, (v) => v);

export const pool = new pg.Pool({ connectionString: env.databaseUrl, max: 10 });

export const query = (text, params) => pool.query(text, params);

/**
 * Chạy fn trong một giao dịch. Dùng cho tạo phiếu giữ chỗ (NFR-08):
 *   await withTransaction(async (client) => {
 *     await client.query('SELECT id FROM classes WHERE id = $1 FOR UPDATE', [classId]);
 *     ... đếm chỗ, kiểm tra trùng, INSERT phiếu ...
 *   });
 */
export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
