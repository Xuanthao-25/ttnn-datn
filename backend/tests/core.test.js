import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { normalizePhone, maskPhone } from '../src/common/phone.js';
import { newRegistrationCode } from '../src/common/registrationCode.js';
import { BusinessError } from '../src/common/errors.js';
import { createApp } from '../src/app.js';

test('chuẩn hóa SĐT', () => {
  assert.equal(normalizePhone('0912345678'), '0912345678');
  assert.equal(normalizePhone('+84912345678'), '0912345678');
  assert.equal(normalizePhone('+84 912.345-678'), '0912345678');
  assert.equal(normalizePhone('091234567'), null);
  assert.equal(normalizePhone('84912345678'), null);
  assert.equal(maskPhone('0912345678'), '0912***678');
});

test('mã phiếu đúng định dạng', () => {
  assert.match(newRegistrationCode(), /^GC-\d{6}-[A-Z0-9]{4}$/);
  assert.match(newRegistrationCode(new Date('2026-12-20T18:30:00Z')), /^GC-261221-/); // 01:30 giờ VN ngày 21
});

test('mã lỗi không tồn tại bị từ chối', () => {
  assert.throws(() => new BusinessError('KHONG_CO', 'x'));
});

test('health, 404 và lỗi dữ liệu đầu vào theo định dạng chung', async () => {
  const app = createApp();
  assert.deepEqual((await request(app).get('/api/v1/health')).body, { status: 'ok' });
  const nf = await request(app).get('/api/v1/khong-ton-tai');
  assert.equal(nf.status, 404);
  assert.equal(nf.body.error.code, 'NOT_FOUND');
  const bad = await request(app).post('/api/v1/auth/login').send({ email: 'sai' });
  assert.equal(bad.status, 400);
  assert.equal(bad.body.error.code, 'VALIDATION_ERROR');
  assert.deepEqual(bad.body.error.fields.sort(), ['email', 'password']);
  const noToken = await request(app).get('/api/v1/auth/me');
  assert.equal(noToken.status, 401);
});
