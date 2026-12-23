import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createAttemptLimiter } from '../src/common/attemptLimiter.js';
import {
  EligibilityRequest, StaffRegistrationCreate, CancelRequest, LookupRequest,
} from '../src/modules/registrations/registrations.routes.js';
import { createApp } from '../src/app.js';

test('bộ đếm lần sai: chặn sau đủ số lần, tự mở sau khi hết cửa sổ, khóa độc lập', () => {
  let t = 0;
  const l = createAttemptLimiter({ maxAttempts: 3, windowMs: 15 * 60 * 1000, now: () => t });
  l.recordFailure('a'); l.recordFailure('a');
  assert.equal(l.isBlocked('a'), false);
  l.recordFailure('a');
  assert.equal(l.isBlocked('a'), true);
  assert.equal(l.isBlocked('b'), false);
  t += 14 * 60 * 1000;
  assert.equal(l.isBlocked('a'), true);
  t += 2 * 60 * 1000; // quá 15 phút kể từ lần sai đầu
  assert.equal(l.isBlocked('a'), false);
});

test('schema dữ liệu vào của API đăng ký', () => {
  assert.ok(EligibilityRequest.safeParse({ classId: 1 }).success);
  assert.ok(!EligibilityRequest.safeParse({ classId: 'x' }).success);
  const student = { fullName: 'Nguyễn An', phone: '0912345678', email: 'a@x.vn' };
  assert.ok(StaffRegistrationCreate.safeParse({ classId: 1, student }).success);
  assert.ok(!StaffRegistrationCreate.safeParse({ classId: 1, student: { ...student, email: 'sai' } }).success);
  assert.ok(!StaffRegistrationCreate.safeParse({ classId: 1, student: { ...student, fullName: 'A' } }).success);
  assert.ok(!CancelRequest.safeParse({}).success); // lý do bắt buộc
  assert.ok(!CancelRequest.safeParse({ reason: '   ' }).success);
  assert.ok(CancelRequest.safeParse({ reason: 'Học viên đổi lịch' }).success);
  assert.ok(LookupRequest.safeParse({ code: 'GC-261221-A7K2', phone: '+84912345678' }).success);
  assert.ok(!LookupRequest.safeParse({ code: 'gc-1', phone: '0912345678' }).success);
  assert.ok(!LookupRequest.safeParse({ code: 'GC-261221-A7K2', phone: '123' }).success);
});

test('API đăng ký: yêu cầu đăng nhập, trừ API-31 và API-32 là công khai', async () => {
  const app = createApp();
  for (const [m, u] of [['get', '/registrations'], ['post', '/registrations'], ['get', '/registrations/1'],
    ['post', '/registrations/1/confirm'], ['post', '/registrations/1/cancel']]) {
    assert.equal((await request(app)[m](`/api/v1${u}`).send({})).status, 401, `${m} ${u}`);
  }
  // công khai: không bị 401 (thân sai nên 400)
  assert.equal((await request(app).post('/api/v1/registrations/check-eligibility').send({})).status, 400);
  assert.equal((await request(app).post('/api/v1/public/registrations/lookup').send({})).status, 400);
  // token sai ở API-31 thì 401
  const bad = await request(app).post('/api/v1/registrations/check-eligibility').set('Authorization', 'Bearer x').send({ classId: 1 });
  assert.equal(bad.status, 401);
});
