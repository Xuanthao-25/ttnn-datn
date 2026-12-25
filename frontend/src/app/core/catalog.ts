import { inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
import { ApiService } from './api.service';
import { Course, Language, Level, Program } from './models';

export interface Catalog {
  languages: Language[];
  programs: Program[];
  levels: Level[];
}

/** Ba danh mục của API-07. Gọi khi khởi tạo component. */
export function catalogResource() {
  const api = inject(ApiService);
  return rxResource({
    stream: () =>
      forkJoin({
        languages: api.get<Language[]>('/languages'),
        programs: api.get<Program[]>('/programs'),
        levels: api.get<Level[]>('/levels'),
      }),
  });
}

/** Khóa học chỉ có programId, levelId; tên lấy từ danh mục. */
export function courseTerms(course: Course, catalog: Catalog) {
  const program = catalog.programs.find((p) => p.id === course.programId);
  return {
    program,
    level: catalog.levels.find((l) => l.id === course.levelId),
    language: catalog.languages.find((l) => l.id === program?.languageId),
  };
}

/** Gom chương trình hoặc trình độ theo ngôn ngữ, dùng cho optgroup của ô chọn. */
export const groupByLanguage = <T extends { languageId: number }>(catalog: Catalog, items: T[]) =>
  catalog.languages
    .map((l) => ({ id: l.id, name: l.name, items: items.filter((i) => i.languageId === l.id) }))
    .filter((group) => group.items.length);
