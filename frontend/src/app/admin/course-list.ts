import { Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { Router } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { catalogResource, courseTerms } from '../core/catalog';
import { Course, Page } from '../core/models';
import { DIALOG_SIZE } from '../shared/dialog-frame';
import { EmptyState } from '../shared/empty-state';
import { FilterSelect } from '../shared/filter-select';
import { VndPipe } from '../shared/labels';
import { Loading } from '../shared/loading';
import { PageHeader } from '../shared/page-header';
import { Pagination } from '../shared/pagination';
import { StatusBadge, statusLabel } from '../shared/status-badge';
import { stepBackWhenEmpty } from '../shared/step-back';
import { CourseDialog, CourseDialogData } from './course-dialog';
import { CourseForm, CourseFormData } from './course-form';

/** Khóa học (API-10), gồm cả khóa đang ẩn. NV chỉ xem. Bộ lọc nằm trên địa chỉ trang. */
@Component({
  selector: 'app-admin-course-list',
  imports: [
    EmptyState,
    FilterSelect,
    Loading,
    MatButton,
    MatIcon,
    MatIconButton,
    PageHeader,
    Pagination,
    StatusBadge,
    VndPipe,
  ],
  template: `
    <app-page-header heading="Khóa học" description="Danh sách khóa học của trung tâm.">
      @if (isAdmin()) {
        <button matButton="filled" type="button" [disabled]="!catalog.hasValue()" (click)="edit()">
          <mat-icon>add</mat-icon>Thêm khóa học
        </button>
      }
    </app-page-header>

    <section class="card filters" aria-labelledby="filter-title">
      <h2 id="filter-title"><mat-icon>tune</mat-icon>Bộ lọc</h2>
      <div class="controls">
        <app-filter-select
          label="Ngôn ngữ"
          allLabel="Tất cả ngôn ngữ"
          [options]="languageOptions()"
          [value]="languageId()"
          (valueChange)="filter({ languageId: $event, levelId: null })"
        />
        <app-filter-select
          label="Trình độ"
          allLabel="Tất cả trình độ"
          [options]="levelOptions()"
          [value]="levelId()"
          (valueChange)="filter({ levelId: $event })"
        />
        <app-filter-select
          label="Trạng thái"
          allLabel="Tất cả trạng thái"
          [options]="statusOptions"
          [value]="isActive()"
          (valueChange)="filter({ isActive: $event })"
        />
        <button
          matButton="outlined"
          type="button"
          (click)="filter({ languageId: null, levelId: null, isActive: null })"
        >
          <mat-icon>restart_alt</mat-icon>Đặt lại
        </button>
      </div>
    </section>

    <section class="card list" aria-labelledby="list-title">
      <h2 id="list-title">
        Danh sách khóa học
        @if (courses.hasValue()) {
          <span class="count" role="status">{{ courses.value().meta.total }} khóa</span>
        }
      </h2>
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
          <table class="data-table">
            <thead>
              <tr>
                <th scope="col">Mã khóa</th>
                <th scope="col">Tên khóa</th>
                <th scope="col">Chương trình</th>
                <th scope="col">Trình độ</th>
                <th scope="col">Học phí</th>
                <th scope="col">Số buổi</th>
                <th scope="col">Trạng thái</th>
                @if (isAdmin()) {
                  <th scope="col">Thao tác</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (c of result.items; track c.id) {
                @let terms = courseTerms(c, catalog.value());
                <tr>
                  <td data-label="Mã khóa">
                    <button type="button" class="link" (click)="open(c)">{{ c.code }}</button>
                  </td>
                  <td data-label="Tên khóa">
                    <span>{{ c.name }}</span>
                  </td>
                  <td data-label="Chương trình">
                    <span class="muted">{{ terms.program?.name ?? '—' }}</span>
                  </td>
                  <td data-label="Trình độ">
                    <span class="muted">{{ terms.level?.name ?? '—' }}</span>
                  </td>
                  <td data-label="Học phí">
                    <span class="fee">{{ c.tuitionFee | vnd }}</span>
                  </td>
                  <td data-label="Số buổi">
                    <span>{{ c.totalSessions }}</span>
                  </td>
                  <td data-label="Trạng thái">
                    <app-status-badge [status]="c.isActive ? 'COURSE_VISIBLE' : 'COURSE_HIDDEN'" />
                  </td>
                  @if (isAdmin()) {
                    <td data-label="Thao tác">
                      <button
                        matIconButton
                        type="button"
                        class="edit"
                        title="Sửa"
                        [attr.aria-label]="'Sửa ' + c.name"
                        (click)="edit(c)"
                      >
                        <mat-icon>edit</mat-icon>
                      </button>
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
          <app-pagination [meta]="result.meta" unit="khóa học" (pageChange)="goToPage($event)" />
        } @else {
          <app-empty-state heading="Không tìm thấy khóa học phù hợp" />
        }
      } @else {
        <app-loading />
      }
    </section>
  `,
  styles: `
    .fee {
      white-space: nowrap;
    }
    .edit {
      margin-left: -10px;
      color: var(--app-primary);
    }
  `,
})
export class AdminCourseList {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  protected readonly isAdmin = inject(AuthService).isAdmin;

  // Lấy từ query của địa chỉ
  readonly languageId = input<string>();
  readonly levelId = input<string>();
  readonly isActive = input<string>();
  readonly page = input<string>();

  protected readonly catalog = catalogResource();
  protected readonly courses = rxResource({
    params: () => ({
      languageId: this.languageId(),
      levelId: this.levelId(),
      isActive: this.isActive(),
      page: this.page(),
      limit: 20,
    }),
    stream: ({ params }) => this.api.get<Page<Course>>('/courses', { params }),
  });
  protected readonly error = computed(() => this.courses.error() ?? this.catalog.error());

  protected readonly languageOptions = computed(() =>
    this.catalog.hasValue()
      ? this.catalog.value().languages.map((l) => ({ value: l.id, label: l.name }))
      : [],
  );
  /** Đã chọn ngôn ngữ thì chỉ hiện trình độ của ngôn ngữ đó. */
  protected readonly levelOptions = computed(() =>
    this.catalog.hasValue()
      ? this.catalog
          .value()
          .levels.filter((l) => !this.languageId() || String(l.languageId) === this.languageId())
          .map((l) => ({ value: l.id, label: l.name }))
      : [],
  );
  protected readonly statusOptions = [
    { value: 'true', label: statusLabel('COURSE_VISIBLE') },
    { value: 'false', label: statusLabel('COURSE_HIDDEN') },
  ];
  protected readonly courseTerms = courseTerms;

  constructor() {
    stepBackWhenEmpty(this.courses, (page) => this.goToPage(page));
  }

  /** Không truyền khóa thì là thêm mới. */
  protected edit(item?: Course): void {
    this.dialog
      .open<CourseForm, CourseFormData, Course>(CourseForm, {
        ...DIALOG_SIZE,
        data: { item, catalog: this.catalog.value()! },
      })
      .afterClosed()
      .subscribe((saved) => saved && this.courses.reload());
  }

  protected open(item: Course): void {
    this.dialog
      .open<CourseDialog, CourseDialogData>(CourseDialog, {
        ...DIALOG_SIZE,
        data: { id: item.id, name: item.name, catalog: this.catalog.value()! },
      })
      .componentInstance.changed.subscribe(() => this.courses.reload());
  }

  /** Đổi bộ lọc thì về trang 1. */
  protected filter(change: Record<string, string | null>): void {
    this.navigate({ ...change, page: null });
  }

  protected goToPage(page: number): void {
    this.navigate({ page });
  }

  protected retry(): void {
    if (this.courses.error()) this.courses.reload();
    if (this.catalog.error()) this.catalog.reload();
  }

  private navigate(queryParams: Record<string, string | number | null>): void {
    void this.router.navigate(['/quan-tri/khoa-hoc'], {
      queryParams,
      queryParamsHandling: 'merge',
    });
  }
}
