// Đối chiếu route với docs/openapi.yaml cho các API đã làm (01..37, 44..46). Không cần CSDL.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import request from 'supertest';
import YAML from 'yaml';
import { createApp } from '../src/app.js';

const spec = YAML.parse(fs.readFileSync(new URL('../../docs/openapi.yaml', import.meta.url), 'utf8'));
const ops = Object.entries(spec.paths).flatMap(([path, methods]) =>
  Object.entries(methods).map(([method, op]) => ({
    n: Number(/API-(\d+)/.exec(op.summary ?? '')?.[1]), method, path,
    isPublic: (op.security ?? []).length === 0 || op.security.some((s) => Object.keys(s).length === 0),
  }))).filter(({ n }) => n <= 37 || (n >= 44 && n <= 46));

test('đặc tả có đủ 40 API cần kiểm tra', () => {
  assert.equal(new Set(ops.map((o) => o.n)).size, 40);
});

test('mọi API không công khai trong đặc tả đều có route và trả 401 khi thiếu token', async () => {
  const app = createApp();
  for (const { n, method, path } of ops.filter((o) => !o.isPublic)) {
    const r = await request(app)[method](`/api/v1${path.replace(/\{\w+\}/, '1')}`);
    assert.equal(r.status, 401, `API-${n} ${method} ${path}`); // route không tồn tại sẽ là 404
    assert.equal(r.body.error.code, 'UNAUTHORIZED');
  }
});

test('API công khai đúng như đặc tả: 01, 07, 27..32', () => {
  assert.deepEqual([...new Set(ops.filter((o) => o.isPublic).map((o) => o.n))].sort((a, b) => a - b), [1, 7, 27, 28, 29, 30, 31, 32]);
});
