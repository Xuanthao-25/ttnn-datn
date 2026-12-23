import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import pg from 'pg';
import { ErrorCode, errorHandler } from '../src/common/errors.js';
import {
  validateParams, validateQuery, idParams, paginationQuery, booleanSchema,
} from '../src/common/validate.js';
import { z } from 'zod';
import '../src/db/pool.js'; // nạp bộ đọc kiểu dữ liệu của pg

// Ứng dụng nhỏ để thử middleware, không cần CSDL
function mini() {
  const app = express();
  app.get('/x/:id', validateParams(idParams), (req, res) => res.json(req.validated.params));
  app.get('/list', validateQuery(paginationQuery.extend({ isActive: booleanSchema.optional() })), (req, res) =>
    res.json(req.validated.query));
  app.get('/loi-pg/:code', (req, res, next) => {
    const base = { code: req.params.code, table: 'levels', constraint: 'levels_language_id_rank_order_key' };
    next(Object.assign(new Error('SELECT secret 0912345678'), {
      ...base, detail: 'Key (language_id, rank_order)=(1, 2) already exists.',
    }));
  });
  app.use(errorHandler);
  return app;
}

test('DATE của pg trả nguyên chuỗi, không bị lùi 1 ngày', () => {
  assert.equal(pg.types.getTypeParser(1082)('2027-01-06'), '2027-01-06');
});

test('ErrorCode có DUPLICATE_VALUE = 409', () => {
  assert.equal(ErrorCode.DUPLICATE_VALUE, 409);
});

test('id không hợp lệ trả 400 VALIDATION_ERROR', async () => {
  const app = mini();
  for (const bad of ['abc', '1.5', '-1', '0', '99999999999']) {
    const r = await request(app).get(`/x/${bad}`);
    assert.equal(r.status, 400, bad);
    assert.equal(r.body.error.code, 'VALIDATION_ERROR');
    assert.deepEqual(r.body.error.fields, ['id']);
  }
  const ok = await request(app).get('/x/12');
  assert.deepEqual(ok.body, { id: 12 });
});

test('query: mặc định page 1, limit 20; limit tối đa 100; boolean chỉ nhận true/false', async () => {
  const app = mini();
  assert.deepEqual((await request(app).get('/list')).body, { page: 1, limit: 20 });
  assert.deepEqual((await request(app).get('/list?page=3&limit=100&isActive=false')).body,
    { page: 3, limit: 100, isActive: false });
  for (const q of ['limit=101', 'limit=0', 'page=0', 'page=abc', 'isActive=1', 'isActive=yes']) {
    const r = await request(app).get(`/list?${q}`);
    assert.equal(r.status, 400, q);
    assert.equal(r.body.error.code, 'VALIDATION_ERROR');
  }
});

test('lỗi trùng 23505 thành DUPLICATE_VALUE 409, không lộ SQL hay giá trị', async () => {
  const r = await request(mini()).get('/loi-pg/23505');
  assert.equal(r.status, 409);
  assert.equal(r.body.error.code, 'DUPLICATE_VALUE');
  assert.deepEqual(r.body.error.fields, ['languageIdRankOrder']);
  const text = JSON.stringify(r.body);
  assert.ok(!text.includes('SELECT') && !text.includes('0912345678') && !text.includes('(1, 2)'));
});

test('khóa ngoại 23503 thành VALIDATION_ERROR 400', async () => {
  const r = await request(mini()).get('/loi-pg/23503');
  assert.equal(r.status, 400);
  assert.equal(r.body.error.code, 'VALIDATION_ERROR');
});

test('zod: z.coerce.boolean không được dùng (chuỗi "false" thành true)', () => {
  assert.equal(z.coerce.boolean().parse('false'), true);
  assert.equal(booleanSchema.parse('false'), false);
});
