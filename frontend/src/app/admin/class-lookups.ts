import { inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
import { ApiService } from '../core/api.service';
import { Course, Language, Teacher } from '../core/models';

export interface ClassLookups {
  courses: Course[];
  teachers: Teacher[];
  languages: Language[];
}

/** Khóa học, giáo viên, ngôn ngữ: API lớp chỉ trả courseId và teacherId nên tên lấy từ đây. */
export function classLookupsResource() {
  const api = inject(ApiService);
  return rxResource({
    stream: () =>
      forkJoin({
        courses: api.getAll<Course>('/courses'),
        teachers: api.getAll<Teacher>('/teachers'),
        languages: api.get<Language[]>('/languages'),
      }),
  });
}

export const courseName = (lookups: ClassLookups, id: number): string =>
  lookups.courses.find((c) => c.id === id)?.name ?? '—';

export const teacherName = (lookups: ClassLookups, id: number | null): string =>
  id === null ? 'Chưa phân công' : (lookups.teachers.find((t) => t.id === id)?.fullName ?? '—');
