// Hàm dùng chung cho test tích hợp (tên không có đuôi .test.js nên không bị chạy như một file test).
// Chỉ kết nối CSDL khi có TEST_DATABASE_URL, không bao giờ dùng CSDL dev.
import request from 'supertest';

const url = process.env.TEST_DATABASE_URL;
export const skip = url ? false : 'Bỏ qua: chưa đặt TEST_DATABASE_URL';
if (url) process.env.DATABASE_URL = url;

const app = url ? (await import('../src/app.js')).createApp() : null;
export const pool = url ? (await import('../src/db/pool.js')).pool : null;

/** Gọi API: call('post', '/languages', { token, body }) */
export function call(method, path, { token, body } = {}) {
  const r = request(app)[method](`/api/v1${path}`);
  if (token) r.set('Authorization', `Bearer ${token}`);
  return body === undefined ? r : r.send(body);
}

export const login = async (email, password) =>
  (await call('post', '/auth/login', { body: { email, password } })).body.accessToken;
export const adminToken = () => login('admin@trungtam.local', 'Admin@123');
export const staffToken = () => login('staff@trungtam.local', 'Staff@123');

/** Chuỗi ngẫu nhiên để dữ liệu của các file test chạy song song không đụng nhau. */
export const rand = () => Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, 'X');
export const randPhone = () => `08${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;

export const one = async (sql, params) => (await pool.query(sql, params)).rows[0];

/** Tạo ngôn ngữ, chương trình, trình độ, khóa, giáo viên riêng rồi dọn sạch sau khi chạy fn. */
export async function withCatalog(fn) {
  const k = rand();
  const lang = (await one('INSERT INTO languages (code, name) VALUES ($1, $1) RETURNING id', [k])).id;
  const prog = (await one("INSERT INTO programs (language_id, name, type) VALUES ($1, $2, 'KIDS') RETURNING id", [lang, k])).id;
  const level = (await one('INSERT INTO levels (language_id, code, name, rank_order) VALUES ($1, $2, $2, 1) RETURNING id', [lang, k])).id;
  const course = (await one(`INSERT INTO courses (program_id, level_id, code, name, tuition_fee, total_sessions, session_minutes)
    VALUES ($1, $2, $3, $3, 1000000, 10, 90) RETURNING id`, [prog, level, k])).id;
  const teacher = (await one('INSERT INTO teachers (full_name) VALUES ($1) RETURNING id', [k])).id;
  await pool.query('INSERT INTO teacher_languages VALUES ($1, $2)', [teacher, lang]);
  try {
    await fn({ k, lang, prog, level, course, teacher });
  } finally {
    await pool.query('DELETE FROM registrations WHERE class_id IN (SELECT id FROM classes WHERE course_id = $1)', [course]);
    await pool.query('DELETE FROM classes WHERE course_id = $1', [course]);
    await pool.query('DELETE FROM courses WHERE id = $2 OR program_id IN (SELECT id FROM programs WHERE language_id = $1)', [lang, course]);
    await pool.query('DELETE FROM teachers WHERE id = $1', [teacher]);
    await pool.query('DELETE FROM programs WHERE language_id = $1', [lang]);
    await pool.query('DELETE FROM levels WHERE language_id = $1', [lang]);
    await pool.query('DELETE FROM languages WHERE id = $1', [lang]);
  }
}
export const classBody = (c, extra = {}) => ({
  courseId: c.course, teacherId: c.teacher, code: `L${rand()}`, mode: 'ONLINE', startDate: '2030-01-07', maxStudents: 5,
  schedules: [{ weekday: 2, startTime: '18:00', endTime: '19:30' }], ...extra,
});
