import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { escapeLike } from '../src/modules/students/students.repository.js';
import { searchTerms } from '../src/modules/students/students.service.js';
import { createApp } from '../src/app.js';

test('escape % và _ trong từ khóa tìm kiếm', () => {
  assert.equal(escapeLike('100%_a\\b'), '100\\%\\_a\\\\b');
});

test('từ khóa +84 được đổi sang 0; từ khóa rỗng không lọc', () => {
  assert.deepEqual(searchTerms('+84 912.345'), { nameTerm: '+84 912.345', phoneTerm: '0912345' });
  assert.deepEqual(searchTerms('0912'), { nameTerm: '0912', phoneTerm: '0912' });
  assert.deepEqual(searchTerms('  '), { nameTerm: null, phoneTerm: null });
  assert.deepEqual(searchTerms(undefined), { nameTerm: null, phoneTerm: null });
});

test('API giáo viên và học viên yêu cầu đăng nhập', async () => {
  const app = createApp();
  for (const [m, u] of [['get', '/teachers'], ['post', '/teachers'], ['patch', '/teachers/1'],
    ['get', '/students'], ['post', '/students'], ['get', '/students/1'], ['patch', '/students/1']]) {
    assert.equal((await request(app)[m](`/api/v1${u}`)).status, 401, `${m} ${u}`);
  }
});
