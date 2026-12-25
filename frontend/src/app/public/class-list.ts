import { Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { Router } from '@angular/router';
import { ApiService } from '../core/api.service';
import { Course, Page, PublicClass } from '../core/models';
import { EmptyState } from '../shared/empty-state';
import { FilterSelect } from '../shared/filter-select';
import { MODE_LABELS } from '../shared/labels';
import { Loading } from '../shared/loading';
import { Pagination } from '../shared/pagination';
import { ClassCard } from './class-card';
import { Hero } from './hero';

/** Lớp đang mở (API-29). Bộ lọc nằm trên địa chỉ trang, nên quay lại từ trang chi tiết vẫn giữ nguyên. */
@Component({
  selector: 'app-class-list',
  imports: [ClassCard, EmptyState, FilterSelect, Hero, Loading, MatButton, MatIcon, Pagination],
  template: `
    <app-hero heading="Lớp đang mở">
      <p>Tìm lớp phù hợp với mục tiêu và lịch học của bạn.</p>
    </app-hero>

    <section class="card filters" aria-labelledby="filter-title">
      <h2 id="filter-title"><mat-icon>tune</mat-icon>Bộ lọc lớp học</h2>
      <div class="controls">
        <app-filter-select
          label="Khóa học"
          allLabel="Tất cả khóa học"
          [options]="courseOptions()"
          [value]="courseId()"
          (valueChange)="filter({ courseId: $event })"
        />
        <app-filter-select
          label="Thứ"
          allLabel="Tất cả các ngày"
          [options]="weekdayOptions"
          [value]="weekday()"
          (valueChange)="filter({ weekday: $event })"
        />
        <app-filter-select
          label="Hình thức"
          allLabel="Tất cả hình thức"
          [options]="modeOptions"
          [value]="mode()"
          (valueChange)="filter({ mode: $event })"
        />
        <button matButton type="button" (click)="reset()">
          <mat-icon>restart_alt</mat-icon>Xóa bộ lọc
        </button>
      </div>
    </section>

    <section class="results" aria-labelledby="results-title">
      <div class="results-head">
        <h2 id="results-title">Danh sách lớp học</h2>
        <p aria-live="polite">
          @if (classes.hasValue()) {
            Tìm thấy <strong>{{ classes.value().meta.total }}</strong> lớp
          }
        </p>
      </div>
      @if (classes.hasValue()) {
        @let result = classes.value();
        @if (result.items.length) {
          <div class="grid">
            @for (item of result.items; track item.id) {
              <app-class-card [item]="item" />
            }
          </div>
          <app-pagination [meta]="result.meta" unit="lớp" (pageChange)="goToPage($event)" />
        } @else {
          <app-empty-state
            heading="Không tìm thấy lớp phù hợp"
            message="Thử đổi hoặc xóa bộ lọc để xem các lớp khác."
          >
            <button matButton="outlined" type="button" (click)="reset()">Xóa bộ lọc</button>
          </app-empty-state>
        }
      } @else if (classes.error(); as error) {
        <app-empty-state
          icon="error"
          heading="Không tải được danh sách lớp"
          [message]="error.message"
        >
          <button matButton="outlined" type="button" (click)="classes.reload()">Thử lại</button>
        </app-empty-state>
      } @else {
        <app-loading />
      }
    </section>
  `,
})
export class ClassList {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  // Lấy từ query của địa chỉ
  readonly courseId = input<string>();
  readonly weekday = input<string>();
  readonly mode = input<string>();
  readonly page = input<string>();

  protected readonly classes = rxResource({
    params: () => ({
      courseId: this.courseId(),
      weekday: this.weekday(),
      mode: this.mode(),
      page: this.page(),
      limit: 6,
    }),
    stream: ({ params }) => this.api.get<Page<PublicClass>>('/public/classes', { params }),
  });
  private readonly courses = rxResource({
    stream: () => this.api.get<Page<Course>>('/public/courses', { params: { limit: 100 } }),
  });

  protected readonly courseOptions = computed(() =>
    this.courses.hasValue()
      ? this.courses.value().items.map((c) => ({ value: c.id, label: c.name }))
      : [],
  );
  protected readonly weekdayOptions = [2, 3, 4, 5, 6, 7, 8].map((d) => ({
    value: d,
    label: d === 8 ? 'Chủ nhật' : `Thứ ${d}`,
  }));
  protected readonly modeOptions = Object.entries(MODE_LABELS).map(([value, label]) => ({
    value,
    label,
  }));

  /** Đổi bộ lọc thì về trang 1 và giữ nguyên vị trí cuộn. */
  protected filter(change: Record<string, string | null>): void {
    void this.router.navigate(['/lop-dang-mo'], {
      queryParams: { ...change, page: null },
      queryParamsHandling: 'merge',
      scroll: 'manual',
    });
  }

  protected goToPage(page: number): void {
    void this.router.navigate(['/lop-dang-mo'], {
      queryParams: { page },
      queryParamsHandling: 'merge',
    });
  }

  protected reset(): void {
    void this.router.navigate(['/lop-dang-mo'], { scroll: 'manual' });
  }
}
