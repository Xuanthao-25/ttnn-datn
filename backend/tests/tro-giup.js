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
