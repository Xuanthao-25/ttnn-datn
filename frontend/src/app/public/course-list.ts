import { Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { Router } from '@angular/router';
import { ApiService } from '../core/api.service';
import { catalogResource } from '../core/catalog';
import { Course, Page } from '../core/models';
import { EmptyState } from '../shared/empty-state';
import { FilterSelect } from '../shared/filter-select';
import { PROGRAM_TYPE_LABELS } from '../shared/labels';
import { Loading } from '../shared/loading';
import { Pagination } from '../shared/pagination';
import { CourseCard } from './course-card';
import { Hero } from './hero';

/** Khóa học đang kích hoạt (API-27). Các lựa chọn của bộ lọc lấy từ API-07. */
@Component({
  selector: 'app-course-list',
  imports: [CourseCard, EmptyState, FilterSelect, Hero, Loading, MatButton, MatIcon, Pagination],
  template: `
    <app-hero heading="Khóa học">
      <p>Tìm khóa học phù hợp với trình độ và mục tiêu của bạn.</p>
    </app-hero>

    <section class="card filters" aria-labelledby="filter-title">
      <h2 id="filter-title"><mat-icon>tune</mat-icon>Bộ lọc khóa học</h2>
      <div class="controls">
        <app-filter-select
          label="Ngôn ngữ"
          allLabel="Tất cả ngôn ngữ"
          [options]="languageOptions()"
          [value]="languageId()"
          (valueChange)="filterLanguage($event)"
        />
        <app-filter-select
          label="Trình độ"
          allLabel="Tất cả trình độ"
          [options]="levelOptions()"
          [value]="levelId()"
          (valueChange)="filter({ levelId: $event })"
        />
        <app-filter-select
          label="Chương trình"
          allLabel="Tất cả chương trình"
          [options]="typeOptions()"
          [value]="programType()"
          (valueChange)="filter({ programType: $event })"
        />
        <button matButton type="button" (click)="reset()">
          <mat-icon>restart_alt</mat-icon>Xóa bộ lọc
        </button>
      </div>
    </section>

    <section class="results" aria-labelledby="results-title">
      <div class="results-head">
        <h2 id="results-title">Danh sách khóa học</h2>
        <p aria-live="polite">
          @if (courses.hasValue()) {
            Tìm thấy <strong>{{ courses.value().meta.total }}</strong> khóa học
          }
        </p>
      </div>
      @if (error(); as err) {
        <app-empty-state
          icon="error"
          heading="Không tải được danh sách khóa học"
          [message]="err.message"
        >
          <button matButton="outlined" type="button" (click)="retry()">Thử lại</button>
        </app-empty-state>
      } @else if (courses.hasValue() && catalog.hasValue()) {
        @let result = courses.value();
        @if (result.items.length) {
          <div class="grid">
            @for (item of result.items; track item.id) {
              <app-course-card [course]="item" [catalog]="catalog.value()" />
            }
          </div>
          <app-pagination [meta]="result.meta" unit="khóa học" (pageChange)="goToPage($event)" />
        } @else {
          <app-empty-state
            heading="Không tìm thấy khóa học phù hợp"
            message="Hãy đổi tiêu chí tìm kiếm hoặc xóa bộ lọc để xem tất cả khóa học."
          >
            <button matButton="outlined" type="button" (click)="reset()">Xóa bộ lọc</button>
          </app-empty-state>
        }
      } @else {
        <app-loading />
      }
    </section>
  `,
})
export class CourseList {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  // Lấy từ query của địa chỉ
  readonly languageId = input<string>();
  readonly levelId = input<string>();
  readonly programType = input<string>();
  readonly page = input<string>();

  protected readonly catalog = catalogResource();
  protected readonly courses = rxResource({
    params: () => ({
      languageId: this.languageId(),
      levelId: this.levelId(),
      programType: this.programType(),
      page: this.page(),
      limit: 6,
    }),
    stream: ({ params }) => this.api.get<Page<Course>>('/public/courses', { params }),
  });
  protected readonly error = computed(() => this.courses.error() ?? this.catalog.error());

  protected readonly languageOptions = computed(() =>
    this.terms().languages.map((l) => ({ value: l.id, label: l.name })),
  );
  /** Đã chọn ngôn ngữ thì chỉ hiện trình độ và chương trình của ngôn ngữ đó. */
  protected readonly levelOptions = computed(() =>
    this.terms()
      .levels.filter((l) => this.matchesLanguage(l.languageId))
      .map((l) => ({ value: l.id, label: l.name })),
  );
  protected readonly typeOptions = computed(() => {
    const types = this.terms()
      .programs.filter((p) => this.matchesLanguage(p.languageId))
      .map((p) => p.type);
    return [...new Set(types)].map((type) => ({ value: type, label: PROGRAM_TYPE_LABELS[type] }));
  });

  private readonly terms = computed(() =>
    this.catalog.hasValue() ? this.catalog.value() : { languages: [], programs: [], levels: [] },
  );

  private matchesLanguage(id: number): boolean {
    return !this.languageId() || String(id) === this.languageId();
  }

  /** Đổi ngôn ngữ thì bỏ trình độ và chương trình đang chọn, vì chúng thuộc ngôn ngữ cũ. */
  protected filterLanguage(languageId: string | null): void {
    this.filter({ languageId, levelId: null, programType: null });
  }

  /** Đổi bộ lọc thì về trang 1 và giữ nguyên vị trí cuộn. */
  protected filter(change: Record<string, string | null>): void {
    void this.router.navigate(['/khoa-hoc'], {
      queryParams: { ...change, page: null },
      queryParamsHandling: 'merge',
      scroll: 'manual',
    });
  }

  protected goToPage(page: number): void {
    void this.router.navigate(['/khoa-hoc'], {
      queryParams: { page },
      queryParamsHandling: 'merge',
    });
  }

  protected reset(): void {
    void this.router.navigate(['/khoa-hoc'], { scroll: 'manual' });
  }

  protected retry(): void {
    if (this.courses.error()) this.courses.reload();
    if (this.catalog.error()) this.catalog.reload();
  }
}
