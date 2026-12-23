import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  weekdayOf, isValidDate, lastSessionDate, timesOverlap, hasInternalOverlap, classesConflict,
} from '../src/common/schedule.js';

const S = (weekday, startTime, endTime) => ({ weekday, startTime, endTime });

test('weekdayOf: 2..7 là thứ hai..thứ bảy, 8 là Chủ nhật', () => {
  assert.equal(weekdayOf('2027-01-04'), 2); // thứ hai
  assert.equal(weekdayOf('2027-01-06'), 4); // thứ tư
  assert.equal(weekdayOf('2027-01-09'), 7); // thứ bảy
  assert.equal(weekdayOf('2027-01-10'), 8); // chủ nhật
});

test('isValidDate loại ngày không tồn tại', () => {
  assert.equal(isValidDate('2027-02-28'), true);
  assert.equal(isValidDate('2027-02-30'), false);
  assert.equal(isValidDate('2027-1-5'), false);
});

test('lastSessionDate: 3 buổi/tuần (2,4,6), 10 buổi từ thứ hai 2027-01-04', () => {
  // tuần 1: 04,06,08 (3) · tuần 2: 11,13,15 (6) · tuần 3: 18,20,22 (9) · buổi 10: 25/01
  assert.equal(lastSessionDate('2027-01-04', [S(2, '18:00', '19:30'), S(4, '18:00', '19:30'), S(6, '18:00', '19:30')], 10), '2027-01-25');
});

test('lastSessionDate: bắt đầu giữa tuần, buổi đầu tính ngay ngày start nếu trùng thứ', () => {
  // start thứ tư 06/01, lịch thứ 2 và 4: buổi 1 = 06/01, buổi 2 = 11/01, buổi 3 = 13/01
  assert.equal(lastSessionDate('2027-01-06', [S(2, '08:00', '09:00'), S(4, '08:00', '09:00')], 1), '2027-01-06');
  assert.equal(lastSessionDate('2027-01-06', [S(2, '08:00', '09:00'), S(4, '08:00', '09:00')], 2), '2027-01-11');
  assert.equal(lastSessionDate('2027-01-06', [S(2, '08:00', '09:00'), S(4, '08:00', '09:00')], 3), '2027-01-13');
});

test('lastSessionDate: Chủ nhật (8) và số buổi cực lớn không treo', () => {
  assert.equal(lastSessionDate('2027-01-04', [S(8, '08:00', '09:00')], 2), '2027-01-17');
  assert.equal(lastSessionDate('2027-01-04', [S(8, '08:00', '09:00')], 2147483647), '9999-12-31');
});

test('timesOverlap: tan 19:30 và học tiếp 19:30 là không trùng', () => {
  assert.equal(timesOverlap(S(2, '18:00', '19:30'), S(2, '19:30', '21:00')), false);
  assert.equal(timesOverlap(S(2, '18:00', '19:30'), S(2, '19:29', '21:00')), true);
});

test('hasInternalOverlap: chỉ chồng khi cùng thứ', () => {
  assert.equal(hasInternalOverlap([S(2, '18:00', '19:30'), S(2, '19:00', '20:00')]), true);
  assert.equal(hasInternalOverlap([S(2, '18:00', '19:30'), S(3, '19:00', '20:00')]), false);
  assert.equal(hasInternalOverlap([S(2, '18:00', '19:30'), S(2, '19:30', '21:00')]), false);
});

test('classesConflict: phải giao cả khoảng ngày, thứ và giờ', () => {
  const a = { startDate: '2027-01-04', totalSessions: 6, schedules: [S(2, '18:00', '19:30'), S(4, '18:00', '19:30')] }; // 04/01..18/01
  const sameTime = { startDate: '2027-01-11', totalSessions: 4, schedules: [S(2, '19:00', '20:30')] };
  const later = { startDate: '2027-03-01', totalSessions: 4, schedules: [S(2, '18:00', '19:30')] };
  const otherDay = { startDate: '2027-01-04', totalSessions: 4, schedules: [S(3, '18:00', '19:30')] };
  const touching = { startDate: '2027-01-04', totalSessions: 4, schedules: [S(2, '19:30', '21:00')] };
  assert.equal(classesConflict(a, sameTime), true);
  assert.equal(classesConflict(a, later), false); // khác thời kỳ
  assert.equal(classesConflict(a, otherDay), false); // khác thứ
  assert.equal(classesConflict(a, touching), false); // chỉ chạm giờ
});
