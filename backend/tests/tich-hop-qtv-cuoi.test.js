// API-06: luôn còn ít nhất một quản trị viên đang hoạt động.
// Các file test chạy song song và có tạo QTV tạm, nên file này dùng bảng accounts riêng trong một schema tạm.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import pg from 'pg';

const url = process.env.TEST_DATABASE_URL;
const schema = `qtv_${process.pid}_${Date.now()}`;
if (url) {
  const u = new URL(url);
  u.searchParams.set('options', `-c search_path=${schema},public`);
  process.env.TEST_DATABASE_URL = u.href;
}
const { skip, pool, call, login, one } = await import('./tro-giup.js');

const setup = async (sql) => {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try { await client.query(sql); } finally { await client.end(); }
};
before(async () => {
  if (url) await setup(`CREATE SCHEMA ${schema}; CREATE TABLE ${schema}.accounts (LIKE public.accounts INCLUDING ALL)`);
});
after(async () => {
  if (!url) return;
  await pool.end();
  await setup(`DROP SCHEMA ${schema} CASCADE`);
});

async function reset(...accounts) {
  await pool.query('DELETE FROM accounts');
  const hash = await bcrypt.hash('MatKhau@1', 4);
  const out = [];
  for (const [i, [role, active]] of accounts.entries()) {
    const email = `a${i}@test.local`;
    const { id } = await one('INSERT INTO accounts (email, password_hash, full_name, role, is_active) VALUES ($1, $2, $1, $3, $4) RETURNING id',
      [email, hash, role, active]);
    out.push({ id, token: active ? await login(email, 'MatKhau@1') : null });
  }
  return out;
}
const patch = (actor, target, body) => call('patch', `/accounts/${target.id}`, { token: actor.token, body });
const activeAdmins = async () => (await one("SELECT count(*) AS n FROM accounts WHERE role = 'ADMIN' AND is_active")).n;

test('không hạ quyền hoặc khóa QTV đang hoạt động cuối cùng', { skip }, async () => {
  const [admin, , staff] = await reset(['ADMIN', true], ['ADMIN', false], ['STAFF', true]); // QTV bị khóa không được tính
  for (const body of [{ role: 'STAFF' }, { isActive: false }, { role: 'STAFF', isActive: false }]) {
    const r = await patch(admin, admin, body);
    assert.deepEqual([r.status, r.body.error?.code], [403, 'FORBIDDEN'], JSON.stringify(body));
  }
  assert.equal(await activeAdmins(), 1);
  assert.equal((await patch(admin, admin, { fullName: 'Tên mới', role: 'ADMIN' })).status, 200);
  assert.equal((await patch(admin, staff, { isActive: false })).status, 200);
});

test('còn QTV khác thì được hạ quyền hoặc khóa, kể cả tự hạ quyền', { skip }, async () => {
  const [a, b, c] = await reset(['ADMIN', true], ['ADMIN', true], ['ADMIN', true]);
  assert.equal((await patch(a, b, { isActive: false })).status, 200);
  assert.equal((await patch(a, a, { role: 'STAFF' })).status, 200);
  assert.equal((await patch(c, c, { role: 'STAFF' })).status, 403); // giờ là người cuối cùng
});

test('hai QTV hạ quyền nhau cùng lúc: luôn còn một QTV', { skip }, async () => {
  for (let i = 0; i < 5; i += 1) {
    const [a, b] = await reset(['ADMIN', true], ['ADMIN', true]);
    const rs = await Promise.all([patch(a, b, { role: 'STAFF' }), patch(b, a, { isActive: false })]);
    assert.deepEqual(rs.map((r) => r.status).sort(), [200, 403], `lần ${i}`);
    assert.equal(await activeAdmins(), 1);
  }
});
