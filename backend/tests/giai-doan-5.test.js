import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';

test('API-20, 21, 22 yêu cầu đăng nhập', async () => {
  const app = createApp();
  for (const [m, u] of [['patch', '/classes/1'], ['patch', '/classes/1/status'], ['get', '/classes/1/registrations']]) {
    assert.equal((await request(app)[m](`/api/v1${u}`)).status, 401, `${m} ${u}`);
  }
});
