// Test tích hợp API-44..46. Cần CSDL riêng: TEST_DATABASE_URL.
// Việc đổi hold_hours sang giá trị khác nằm ở tich-hop-dang-ky.test.js, vì các file test chạy song song.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { adminToken, call, one, pool, skip, staffToken } from './tro-giup.js';

const { overview } = skip ? {} : await import('../src/modules/stats/stats.service.js');
after(() => pool?.end());

test('API-44..46: NV bị 403, không có token bị 401', { skip }, async () => {
  const staff = await staffToken();
  for (const [method, path, body] of [
    ['get', '/settings'], ['put', '/settings/hold_hours', { value: '48' }], ['get', '/stats/overview'],
  ]) {
    const forbidden = await call(method, path, { token: staff, body });
    assert.equal(forbidden.status, 403, path);
    assert.equal(forbidden.body.error.code, 'FORBIDDEN');
    assert.equal((await call(method, path, { body })).status, 401, path);
  }
});

test('API-44: danh sách cấu hình là mảng, giá trị dạng chuỗi', { skip }, async () => {
  const r = await call('get', '/settings', { token: await adminToken() });
  assert.equal(r.status, 200);
  const hold = r.body.find((s) => s.key === 'hold_hours');
  assert.deepEqual(Object.keys(hold).sort(), ['description', 'key', 'value']);
  assert.equal(typeof hold.value, 'string');
});

test('API-45: hold_hours chỉ nhận số nguyên 1 đến 168, sai thì 400 và không đổi', { skip }, async () => {
  const token = await adminToken();
  const stored = () => one("SELECT value FROM system_settings WHERE key = 'hold_hours'");
  const before = await stored();
  for (const value of ['0', '169', '-1', '1.5', '1e2', '048', ' 48', '48 ', 'abc', '', '9999', 48, null, undefined]) {
    const r = await call('put', '/settings/hold_hours', { token, body: { value } });
    assert.equal(r.status, 400, JSON.stringify(value));
    assert.equal(r.body.error.code, 'VALIDATION_ERROR');
    assert.deepEqual(r.body.error.fields, ['value']);
  }
  assert.deepEqual(await stored(), before);
});

test('API-45: khóa không tồn tại trả 404, không tạo khóa mới', { skip }, async () => {
  const token = await adminToken();
  for (const key of ['khong_co', 'HOLD_HOURS', 'constructor']) {
    const r = await call('put', `/settings/${key}`, { token, body: { value: '48' } });
    assert.equal(r.status, 404, key);
    assert.equal(r.body.error.code, 'NOT_FOUND');
  }
  assert.equal((await one("SELECT count(*) AS n FROM system_settings WHERE key = 'khong_co'")).n, 0);
});

test('API-46: đúng cấu trúc trong đặc tả', { skip }, async () => {
  const r = await call('get', '/stats/overview', { token: await adminToken() });
  assert.equal(r.status, 200);
  assert.deepEqual(Object.keys(r.body).sort(),
    ['expiredRate', 'fullClasses', 'handedOffConversations', 'registrationsByStatus']);
  const byStatus = r.body.registrationsByStatus;
  assert.deepEqual(Object.keys(byStatus).sort(), ['CANCELLED', 'CONFIRMED', 'EXPIRED', 'HOLD']);
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
  assert.equal(r.body.expiredRate, total ? byStatus.EXPIRED / total : 0);
});

/**
 * Chạy fn trên bản sao rỗng của các bảng thống kê: bảng tạm che bảng thật trong một kết nối, hoàn tác khi xong.
 * Nhờ vậy số liệu đoán trước được dù các file test khác đang ghi song song.
 */
async function withEmptyTables(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const view = (await client.query("SELECT pg_get_viewdef('public.v_class_seats'::regclass) AS sql")).rows[0].sql;
    for (const t of ['classes', 'registrations', 'conversations']) {
      await client.query(`CREATE TEMP TABLE ${t} (LIKE public.${t} INCLUDING INDEXES)`);
      await client.query(`ALTER TABLE pg_temp.${t} ${(await client.query(
        `SELECT string_agg(format('ALTER COLUMN %I DROP NOT NULL', column_name), ', ') AS sql
         FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = $1 AND is_nullable = 'NO' AND column_name <> 'id'`, [t])).rows[0].sql}`);
    }
    await client.query(`CREATE TEMP VIEW v_class_seats AS ${view}`);
    await fn(client);
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
}

test('API-46: chưa có phiếu thì expiredRate bằng 0', { skip }, () => withEmptyTables(async (client) => {
  assert.deepEqual(await overview(client), {
    registrationsByStatus: { HOLD: 0, CONFIRMED: 0, CANCELLED: 0, EXPIRED: 0 },
    fullClasses: 0, expiredRate: 0, handedOffConversations: 0,
  });
}));

test('API-46: HOLD quá hạn tính là EXPIRED; chỉ đếm lớp OPEN hết chỗ', { skip }, () => withEmptyTables(async (client) => {
  // Lớp 1: OPEN, đầy. Lớp 2: OPEN, chỉ có HOLD quá hạn nên còn chỗ. Lớp 3: đầy nhưng CLOSED. Lớp 4: OPEN, còn 1 chỗ.
  await client.query(`INSERT INTO classes (id, status, max_students) VALUES
    (1, 'OPEN', 2), (2, 'OPEN', 1), (3, 'CLOSED', 1), (4, 'OPEN', 2)`);
  await client.query(`INSERT INTO registrations (id, class_id, status, expires_at) VALUES
    (1, 1, 'CONFIRMED', now() - interval '1 day'), (2, 1, 'HOLD', now() + interval '1 hour'),
    (3, 2, 'HOLD', now() - interval '1 minute'), (4, 2, 'EXPIRED', now() - interval '1 day'),
    (5, 3, 'CONFIRMED', now()), (6, 4, 'CONFIRMED', now()),
    (7, 4, 'CANCELLED', now() + interval '1 hour'), (8, 4, 'CANCELLED', now())`);
  await client.query("INSERT INTO conversations (id, status) VALUES (1, 'ACTIVE'), (2, 'HANDED_OFF'), (3, 'HANDED_OFF')");
  assert.deepEqual(await overview(client), {
    registrationsByStatus: { HOLD: 1, CONFIRMED: 3, CANCELLED: 2, EXPIRED: 2 },
    fullClasses: 1, expiredRate: 0.25, handedOffConversations: 2,
  });
}));
