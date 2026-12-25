import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { Router } from '@angular/router';
import { ApiService } from '../core/api.service';
import { ClassItem, Page } from '../core/models';
import { DIALOG_SIZE } from '../shared/dialog-frame';
import { EmptyState } from '../shared/empty-state';
import { FilterSelect } from '../shared/filter-select';
import { Loading } from '../shared/loading';
import { PageHeader } from '../shared/page-header';
import { Pagination } from '../shared/pagination';
import { StatusBadge, classBadge, statusLabel } from '../shared/status-badge';
import { stepBackWhenEmpty } from '../shared/step-back';
import { scheduleLines } from '../shared/weekly-schedule';
import { ClassDialog, ClassDialogData } from './class-dialog';
import { ClassForm, ClassFormData } from './class-form';
import { classLookupsResource, courseName, teacherName } from './class-lookups';

/** Lớp học (API-17). Bộ lọc nằm trên địa chỉ trang. */
@Component({
  selector: 'app-admin-class-list',
  imports: [
    DatePipe,
    EmptyState,
    FilterSelect,
    Loading,
    MatButton,
    MatIcon,
    MatIconButton,
    PageHeader,
    Pagination,
    StatusBadge,
  ],
  template: `
    <app-page-header
      heading="Lớp học"
      description="Quản lý lịch học, sĩ số và trạng thái các lớp tại trung tâm."
    >
      <button matButton="filled" type="button" [disabled]="!lookups.hasValue()" (click)="add()">
        <mat-icon>add</mat-icon>Thêm lớp
      </button>
    </app-page-header>

    <section class="card filters" aria-labelledby="filter-title">
      <h2 id="filter-title"><mat-icon>tune</mat-icon>Bộ lọc</h2>
      <div class="controls" style="--filters: 2">
        <app-filter-select
          label="Khóa học"
          allLabel="Tất cả khóa học"
          [options]="courseOptions()"
          [value]="courseId()"
          (valueChange)="filter({ courseId: $event })"
        />
        <app-filter-select
          label="Trạng thái"
          allLabel="Tất cả trạng thái"
          [options]="statusOptions"
          [value]="status()"
          (valueChange)="filter({ status: $event })"
        />
        <button
          matButton="outlined"
          type="button"
          (click)="filter({ courseId: null, status: null })"
        >
          <mat-icon>restart_alt</mat-icon>Đặt lại
        </button>
      </div>
    </section>

    <section class="card list" aria-labelledby="list-title">
      <h2 id="list-title">
        Danh sách lớp học
        @if (classes.hasValue()) {
          <span class="count" role="status">{{ classes.value().meta.total }} lớp</span>
        }
      </h2>
      @if (error(); as err) {
        <app-empty-state
          icon="error"
          heading="Không tải được danh sách lớp"
          [message]="err.message"
        >
          <button matButton="outlined" type="button" (click)="retry()">Thử lại</button>
        </app-empty-state>
      } @else if (classes.hasValue() && lookups.hasValue()) {
        @let result = classes.value();
        @let names = lookups.value();
        @if (result.items.length) {
          <table class="data-table">
            <thead>
              <tr>
                <th scope="col">Mã lớp</th>
                <th scope="col">Khóa học</th>
                <th scope="col">Giáo viên</th>
                <th scope="col">Lịch học</th>
                <th scope="col">Khai giảng</th>
                <th scope="col">Đã chiếm/Sĩ số</th>
                <th scope="col">Trạng thái</th>
                <th scope="col">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              @for (c of result.items; track c.id) {
                <tr>
                  <td data-label="Mã lớp">
                    <button type="button" class="link" (click)="open(c)">{{ c.code }}</button>
                  </td>
                  <td data-label="Khóa học">
                    <span>{{ courseName(names, c.courseId) }}</span>
                  </td>
                  <td data-label="Giáo viên">
                    <span [class.muted]="c.teacherId === null">{{
                      teacherName(names, c.teacherId)
                    }}</span>
                  </td>
                  <td data-label="Lịch học">
                    <span class="muted">
                      @for (line of scheduleLines(c.schedules); track line) {
                        <span class="line">{{ line }}</span>
                      }
                    </span>
                  </td>
                  <td data-label="Khai giảng">
                    <span class="muted date">{{ c.startDate | date: 'dd/MM/yyyy' }}</span>
                  </td>
                  <td data-label="Đã chiếm/Sĩ số">
                    <span>{{ c.occupiedSeats }}/{{ c.maxStudents }}</span>
                  </td>
                  <td data-label="Trạng thái">
                    <app-status-badge [status]="classBadge(c.status, c.isFull)" />
                  </td>
                  <td data-label="Thao tác">
                    <button
                      matIconButton
                      type="button"
                      class="view"
                      title="Xem chi tiết"
                      [attr.aria-label]="'Xem lớp ' + c.code"
                      (click)="open(c)"
                    >
                      <mat-icon>visibility</mat-icon>
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
          <app-pagination [meta]="result.meta" unit="lớp" (pageChange)="goToPage($event)" />
        } @else {
          <app-empty-state heading="Không tìm thấy lớp phù hợp" />
        }
      } @else {
        <app-loading />
      }
    </section>
  `,
  styles: `
    .line {
      display: block;
    }
    .date {
      white-space: nowrap;
    }
    .view {
      margin-left: -10px;
      color: var(--app-primary);
    }
  `,
})
export class AdminClassList {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);

  // Lấy từ query của địa chỉ
  readonly courseId = input<string>();
  readonly status = input<string>();
  readonly page = input<string>();

  protected readonly lookups = classLookupsResource();
  protected readonly classes = rxResource({
    params: () => ({
      courseId: this.courseId(),
      status: this.status(),
      page: this.page(),
      limit: 20,
    }),
    stream: ({ params }) => this.api.get<Page<ClassItem>>('/classes', { params }),
  });
  protected readonly error = computed(() => this.classes.error() ?? this.lookups.error());

  protected readonly courseOptions = computed(() =>
    this.lookups.hasValue()
      ? this.lookups.value().courses.map((c) => ({ value: c.id, label: c.name }))
      : [],
  );
  protected readonly statusOptions = (['UPCOMING', 'OPEN', 'CLOSED'] as const).map((value) => ({
    value,
    label: statusLabel(value),
  }));
  protected readonly courseName = courseName;
  protected readonly teacherName = teacherName;
  protected readonly scheduleLines = scheduleLines;
  protected readonly classBadge = classBadge;

  constructor() {
    stepBackWhenEmpty(this.classes, (page) => this.goToPage(page));
  }

  protected add(): void {
    this.dialog
      .open<ClassForm, ClassFormData, boolean>(ClassForm, {
        ...DIALOG_SIZE,
        data: { lookups: this.lookups.value()! },
      })
      .afterClosed()
      .subscribe((saved) => saved && this.classes.reload());
  }

  protected open(item: ClassItem): void {
    this.dialog
      .open<ClassDialog, ClassDialogData>(ClassDialog, {
        ...DIALOG_SIZE,
        data: { id: item.id, code: item.code, lookups: this.lookups.value()! },
      })
      .componentInstance.changed.subscribe(() => this.classes.reload());
  }

  /** Đổi bộ lọc thì về trang 1. */
  protected filter(change: Record<string, string | null>): void {
    this.navigate({ ...change, page: null });
  }

  protected goToPage(page: number): void {
    this.navigate({ page });
  }

  protected retry(): void {
    if (this.classes.error()) this.classes.reload();
    if (this.lookups.error()) this.lookups.reload();
  }

  private navigate(queryParams: Record<string, string | number | null>): void {
    void this.router.navigate(['/quan-tri/lop-hoc'], {
      queryParams,
      queryParamsHandling: 'merge',
    });
  }
}
