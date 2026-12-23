import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { ClassCreate } from '../src/modules/classes/classes.routes.js';
import { createApp } from '../src/app.js';

const base = {
  courseId: 1, code: 'T-01', mode: 'OFFLINE', campus: 'Cơ sở 1', startDate: '2027-01-04', maxStudents: 20,
  schedules: [{ weekday: 2, startTime: '18:00', endTime: '19:30' }],
};
const fieldsOf = (input) => {
  const r = ClassCreate.safeParse(input);
  return r.success ? null : [...new Set(r.error.issues.map((i) => i.path.join('.')))]; // validateBody cũng loại trùng
};

test('ClassCreate: dữ liệu đúng được chấp nhận', () => {
  assert.equal(fieldsOf(base), null);
  assert.equal(fieldsOf({ ...base, mode: 'ONLINE', campus: undefined, teacherId: null }), null);
});

test('ClassCreate: OFFLINE bắt buộc campus', () => {
  assert.deepEqual(fieldsOf({ ...base, campus: undefined }), ['campus']);
  assert.deepEqual(fieldsOf({ ...base, campus: '  ' }), ['campus']);
});

test('ClassCreate: endTime phải sau startTime, giờ đúng HH:mm', () => {
  assert.ok(fieldsOf({ ...base, schedules: [{ weekday: 2, startTime: '19:30', endTime: '19:30' }] }).includes('schedules.0.endTime'));
  assert.ok(fieldsOf({ ...base, schedules: [{ weekday: 2, startTime: '9:00', endTime: '10:00' }] }));
  assert.ok(fieldsOf({ ...base, schedules: [{ weekday: 2, startTime: '18:00', endTime: '24:00' }] }));
});

test('ClassCreate: thứ ngoài 2..8, không có buổi, buổi chồng nhau bị từ chối', () => {
  const s = (weekday, startTime, endTime) => ({ weekday, startTime, endTime });
  assert.ok(fieldsOf({ ...base, schedules: [s(1, '18:00', '19:00')] }));
  assert.ok(fieldsOf({ ...base, schedules: [s(9, '18:00', '19:00')] }));
  assert.ok(fieldsOf({ ...base, schedules: [] }));
  assert.ok(fieldsOf({ ...base, schedules: [s(2, '18:00', '19:30'), s(2, '19:00', '20:00')] }));
  assert.equal(fieldsOf({ ...base, schedules: [s(2, '18:00', '19:30'), s(2, '19:30', '21:00')] }), null); // chỉ chạm giờ
  assert.equal(fieldsOf({ ...base, schedules: [s(8, '18:00', '19:30'), s(2, '18:00', '19:30')] }), null);
});

test('ClassCreate: ngày không tồn tại, sĩ số không dương bị từ chối', () => {
  assert.ok(fieldsOf({ ...base, startDate: '2027-02-30' }));
  assert.ok(fieldsOf({ ...base, startDate: '04/01/2027' }));
  assert.ok(fieldsOf({ ...base, maxStudents: 0 }));
});

test('API lớp học yêu cầu đăng nhập', async () => {
  const app = createApp();
  for (const [m, u] of [['get', '/classes'], ['post', '/classes'], ['get', '/classes/1']]) {
    assert.equal((await request(app)[m](`/api/v1${u}`)).status, 401, `${m} ${u}`);
  }
});
