import { BusinessError } from '../../common/errors.js';
import { schedulesOf } from '../classes/classes.repository.js';
import { toScheduleDto } from '../classes/classes.service.js';
import * as courses from '../courses/courses.service.js';
import * as repo from './public.repository.js';

/** Chỉ các trường của PublicClass trong đặc tả; giáo viên chỉ có tên, không có SĐT hay email. */
const toPublicClassDto = (c, schedules) => ({
  id: c.id, code: c.code, courseName: c.course_name, teacherName: c.teacher_name,
  mode: c.mode, campus: c.campus, startDate: c.start_date, tuitionFee: Number(c.tuition_fee),
  availableSeats: c.available_seats,
  schedules: schedules.map(toScheduleDto),
});

async function withSchedules(rows) {
  const all = rows.length ? await schedulesOf(rows.map((r) => r.id)) : [];
  return rows.map((r) => toPublicClassDto(r, all.filter((s) => s.class_id === r.id)));
}

/** API-27: chỉ khóa đang kích hoạt. */
export const listCourses = (filters) => courses.list({ ...filters, isActive: true });

/** API-28: khóa đang ẩn trả cùng lỗi với khóa không tồn tại. */
export async function getCourse(id) {
  const course = await courses.get(id);
  if (!course.isActive) throw new BusinessError('NOT_FOUND', 'Không tìm thấy khóa học');
  return course;
}

/** API-29: lớp OPEN của khóa đang kích hoạt; lớp hết chỗ vẫn hiện với availableSeats = 0. */
export async function listClasses({ page, limit, ...filters }) {
  const { rows, total } = await repo.listClasses({ ...filters, limit, offset: (page - 1) * limit });
  return { items: await withSchedules(rows), meta: { page, limit, total } };
}

/** API-30: lớp không OPEN hoặc khóa đang ẩn trả cùng lỗi với lớp không tồn tại. */
export async function getClass(id) {
  const row = await repo.findClass(id);
  if (!row) throw new BusinessError('CLASS_NOT_FOUND', 'Không tìm thấy lớp học');
  return (await withSchedules([row]))[0];
}
