import { BusinessError } from '../../common/errors.js';
import { classesConflict } from '../../common/schedule.js';
import { withTransaction } from '../../db/pool.js';
import { toRegistrationDto } from '../students/students.service.js';
import * as repo from './classes.repository.js';

export const toScheduleDto = (s) => ({ weekday: s.weekday, startTime: s.start_time, endTime: s.end_time });

export const toClassDto = (c, schedules) => ({
  id: c.id, courseId: c.course_id, teacherId: c.teacher_id, code: c.code, mode: c.mode, campus: c.campus,
  startDate: c.start_date, maxStudents: c.max_students, status: c.status,
  isFull: c.available_seats <= 0, // suy ra, không lưu
  occupiedSeats: c.occupied_seats, availableSeats: c.available_seats,
  schedules: schedules.map(toScheduleDto),
});

async function withSchedules(rows, client) {
  const all = rows.length ? await repo.schedulesOf(rows.map((r) => r.id), client) : [];
  return rows.map((r) => toClassDto(r, all.filter((s) => s.class_id === r.id)));
}

/** API-17 */
export async function list({ page, limit, courseId, status }) {
  const { rows, total } = await repo.list({ courseId, status, limit, offset: (page - 1) * limit });
  return { items: await withSchedules(rows), meta: { page, limit, total } };
}

/** API-18 */
export async function get(id, client) {
  const row = await repo.findById(id, client);
  if (!row) throw new BusinessError('CLASS_NOT_FOUND', 'Không tìm thấy lớp học');
  return (await withSchedules([row], client))[0];
}

/**
 * Giáo viên phải tồn tại, đang hoạt động và dạy ngôn ngữ của khóa. Khóa dòng giáo viên (FOR UPDATE)
 * để hai yêu cầu cùng gán một giáo viên được xử lý lần lượt. Dùng lại ở API-20, API-21.
 */
export async function lockAndCheckTeacher(teacherId, languageId, client) {
  const teacher = await repo.lockTeacher(teacherId, client);
  if (!teacher) throw new BusinessError('VALIDATION_ERROR', 'Giáo viên không tồn tại', { fields: ['teacherId'] });
  if (!teacher.is_active) throw new BusinessError('VALIDATION_ERROR', 'Giáo viên đã ngừng hoạt động', { fields: ['teacherId'] });
  if (!teacher.language_ids.includes(languageId)) {
    throw new BusinessError('TEACHER_LANGUAGE_MISMATCH', 'Giáo viên không dạy ngôn ngữ của khóa học này', { fields: ['teacherId'] });
  }
}

/**
 * Báo TEACHER_SCHEDULE_CONFLICT nếu giáo viên đã có lớp (không CLOSED, khác lớp excludeClassId) giao cả
 * khoảng ngày, thứ và giờ. Phải gọi sau lockAndCheckTeacher trong cùng giao dịch.
 */
export async function assertNoTeacherConflict({
  teacherId, startDate, totalSessions, schedules, excludeClassId, fields = ['teacherId', 'schedules'],
}, client) {
  const others = await repo.teacherActiveClasses(teacherId, excludeClassId, client);
  if (!others.length) return;
  const all = await repo.schedulesOf(others.map((o) => o.id), client);
  const mine = { startDate, totalSessions, schedules };
  for (const o of others) {
    const theirs = {
      startDate: o.start_date,
      totalSessions: o.total_sessions,
      schedules: all.filter((s) => s.class_id === o.id).map(toScheduleDto),
    };
    if (classesConflict(mine, theirs)) {
      throw new BusinessError('TEACHER_SCHEDULE_CONFLICT', `Giáo viên đã có lớp ${o.code} trùng lịch`,
        { fields, conflictClassCode: o.code });
    }
  }
}

/**
 * API-13: đổi số buổi làm đổi ngày kết thúc của mọi lớp thuộc khóa, nên kiểm tra lại trùng lịch các lớp chưa CLOSED.
 * Gọi sau khi đã ghi số buổi mới, trong cùng giao dịch đang khóa dòng khóa học.
 */
export async function assertNoConflictForCourse(courseId, totalSessions, client) {
  const classes = await repo.assignedOpenClassesOfCourse(courseId, client);
  if (!classes.length) return;
  await repo.lockTeachers(classes.map((c) => c.teacher_id), client);
  const all = await repo.schedulesOf(classes.map((c) => c.id), client);
  for (const c of classes) {
    await assertNoTeacherConflict({
      teacherId: c.teacher_id, startDate: c.start_date, totalSessions,
      schedules: all.filter((s) => s.class_id === c.id).map(toScheduleDto), excludeClassId: c.id, fields: ['totalSessions'],
    }, client);
  }
}

/** API-19: tạo lớp và lịch trong một giao dịch, trạng thái ban đầu UPCOMING. */
export const create = (body) =>
  withTransaction(async (client) => {
    const course = await repo.lockCourseShared(body.courseId, client);
    if (!course) throw new BusinessError('VALIDATION_ERROR', 'Khóa học không tồn tại', { fields: ['courseId'] });
    const data = { teacherId: null, campus: null, ...body };
    if (data.teacherId !== null) {
      await lockAndCheckTeacher(data.teacherId, course.language_id, client);
      await assertNoTeacherConflict({
        teacherId: data.teacherId, startDate: data.startDate, totalSessions: course.total_sessions, schedules: data.schedules,
      }, client);
    }
    const id = await repo.insert(data, client);
    await repo.insertSchedules(id, data.schedules, client);
    return get(id, client);
  });

// ---------- Giai đoạn 5 ----------

/** Chuyển trạng thái được phép (đã chốt): UPCOMING→OPEN, UPCOMING→CLOSED, OPEN→CLOSED, CLOSED→OPEN. */
const TRANSITIONS = { UPCOMING: ['OPEN', 'CLOSED'], OPEN: ['CLOSED'], CLOSED: ['OPEN'] };

const noTeacherForOpen = () =>
  new BusinessError('INVALID_STATUS_TRANSITION', 'Lớp đang mở phải có giáo viên', { fields: ['teacherId'] });

/** API-20: trường không gửi thì giữ nguyên; mọi kiểm tra chạy trên giá trị sau khi gộp. */
export const update = (id, patch) =>
  withTransaction(async (client) => {
    const cur = await repo.lockClass(id, client);
    if (!cur) throw new BusinessError('CLASS_NOT_FOUND', 'Không tìm thấy lớp học');
    const curSchedules = (await repo.schedulesOf([id], client)).map(toScheduleDto);

    const m = {
      courseId: cur.course_id, teacherId: cur.teacher_id, code: cur.code, mode: cur.mode, campus: cur.campus,
      startDate: cur.start_date, maxStudents: cur.max_students, schedules: curSchedules,
    };
    for (const [k, v] of Object.entries(patch)) if (v !== undefined) m[k] = v;

    if (m.mode === 'OFFLINE' && !m.campus) {
      throw new BusinessError('VALIDATION_ERROR', 'Lớp OFFLINE phải có campus', { fields: ['campus'] });
    }
    const course = await repo.lockCourseShared(m.courseId, client);
    if (!course) throw new BusinessError('VALIDATION_ERROR', 'Khóa học không tồn tại', { fields: ['courseId'] });

    if (m.maxStudents < (await repo.occupiedSeats(id, client))) {
      throw new BusinessError('MAX_STUDENTS_TOO_LOW', 'Sĩ số mới nhỏ hơn số chỗ đã có người giữ hoặc xác nhận', { fields: ['maxStudents'] });
    }
    if (cur.status === 'OPEN' && m.teacherId === null) throw noTeacherForOpen();

    // Kiểm tra lại ngôn ngữ và trùng lịch trên giá trị sau khi gộp, loại trừ chính lớp này
    if (m.teacherId !== null) {
      await lockAndCheckTeacher(m.teacherId, course.language_id, client);
      await assertNoTeacherConflict({
        teacherId: m.teacherId, startDate: m.startDate, totalSessions: course.total_sessions, schedules: m.schedules, excludeClassId: id,
      }, client);
    }

    await repo.updateClass(id, m, client);
    if (patch.schedules !== undefined) {
      await repo.deleteSchedules(id, client);
      await repo.insertSchedules(id, m.schedules, client);
    }
    return get(id, client);
  });

/** API-21 */
export const changeStatus = (id, newStatus) =>
  withTransaction(async (client) => {
    const cur = await repo.lockClass(id, client);
    if (!cur) throw new BusinessError('CLASS_NOT_FOUND', 'Không tìm thấy lớp học');
    if (!TRANSITIONS[cur.status].includes(newStatus)) {
      throw new BusinessError('INVALID_STATUS_TRANSITION', `Không thể chuyển lớp từ ${cur.status} sang ${newStatus}`);
    }
    if (newStatus === 'OPEN') {
      if (cur.teacher_id === null) throw noTeacherForOpen();
      // Mở lớp (từ UPCOMING hay CLOSED) đều kiểm tra lại: giáo viên còn hoạt động, đúng ngôn ngữ, không trùng lịch
      const course = await repo.lockCourseShared(cur.course_id, client);
      await lockAndCheckTeacher(cur.teacher_id, course.language_id, client);
      await assertNoTeacherConflict({
        teacherId: cur.teacher_id, startDate: cur.start_date, totalSessions: course.total_sessions,
        schedules: (await repo.schedulesOf([id], client)).map(toScheduleDto), excludeClassId: id,
      }, client);
    }
    await repo.updateStatus(id, newStatus, client);
    return get(id, client);
  });

/** API-22 */
export async function listRegistrations(classId, { page, limit, status }) {
  if (!(await repo.classExists(classId))) throw new BusinessError('CLASS_NOT_FOUND', 'Không tìm thấy lớp học');
  const { rows, total } = await repo.listRegistrations({ classId, status, limit, offset: (page - 1) * limit });
  return { items: rows.map(toRegistrationDto), meta: { page, limit, total } };
}
