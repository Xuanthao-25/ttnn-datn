import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { Subject, debounceTime, distinctUntilChanged, map } from 'rxjs';
import { ApiService } from '../core/api.service';
import { catalogResource } from '../core/catalog';
import { Page, Student } from '../core/models';
import { DIALOG_SIZE } from '../shared/dialog-frame';
import { EmptyState } from '../shared/empty-state';
import { Loading } from '../shared/loading';
import { PageHeader } from '../shared/page-header';
import { Pagination } from '../shared/pagination';
import { StudentDialog, StudentDialogData } from './student-dialog';
import { StudentForm, StudentFormData } from './student-form';

/**
 * Học viên (API-23). Từ khóa có thể là SĐT nên không đưa lên địa chỉ trang,
 * để SĐT không nằm trong lịch sử trình duyệt hay log máy chủ.
 */
@Component({
  selector: 'app-student-list',
  imports: [
    DatePipe,
    EmptyState,
    Loading,
    MatButton,
    MatFormFieldModule,
    MatIcon,
    MatIconButton,
    MatInput,
    PageHeader,
    Pagination,
  ],
  template: `
    <app-page-header
      heading="Học viên"
      description="Tra cứu hồ sơ và lịch sử đăng ký của học viên."
    >
      <button matButton="filled" type="button" (click)="add()">
        <mat-icon>add</mat-icon>Thêm học viên
      </button>
    </app-page-header>

    <section class="card list" aria-labelledby="list-title">
      <h2 id="list-title">
        Danh sách học viên
        @if (students.hasValue()) {
          <span class="count" role="status">{{ students.value().meta.total }} học viên</span>
        }
      </h2>
      <mat-form-field class="search">
        <mat-icon matPrefix>search</mat-icon>
        <input
          #box
          matInput
          type="search"
          maxlength="100"
          autocomplete="off"
          aria-label="Tìm theo tên hoặc số điện thoại"
          placeholder="Tìm theo tên hoặc số điện thoại"
          (input)="typed.next(box.value)"
        />
      </mat-form-field>
      @if (students.hasValue()) {
        @let result = students.value();
        @if (result.items.length) {
          <table class="data-table">
            <thead>
              <tr>
                <th scope="col">Họ tên</th>
                <th scope="col">Số điện thoại</th>
                <th scope="col">Email</th>
                <th scope="col">Trình độ</th>
                <th scope="col">Ngày tạo</th>
                <th scope="col">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              @for (s of result.items; track s.id) {
                <tr>
                  <td data-label="Họ tên">
                    <button type="button" class="link" (click)="open(s)">{{ s.fullName }}</button>
                  </td>
                  <td data-label="Số điện thoại">
                    <span>{{ s.phone }}</span>
                  </td>
                  <td data-label="Email">
                    <span class="muted">{{ s.email || '—' }}</span>
                  </td>
                  <td data-label="Trình độ">
                    <span class="muted">{{ levelName(s.declaredLevelId) }}</span>
                  </td>
                  <td data-label="Ngày tạo">
                    <span class="muted">{{ s.createdAt | date: 'dd/MM/yyyy' : '+0700' }}</span>
                  </td>
                  <td data-label="Thao tác">
                    <button
                      matIconButton
                      type="button"
                      class="view"
                      title="Xem hồ sơ"
                      [attr.aria-label]="'Xem hồ sơ ' + s.fullName"
                      (click)="open(s)"
                    >
                      <mat-icon>visibility</mat-icon>
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
          <app-pagination [meta]="result.meta" unit="học viên" (pageChange)="goToPage($event)" />
        } @else {
          <app-empty-state
            [heading]="query().q ? 'Không tìm thấy học viên phù hợp' : 'Chưa có học viên nào'"
          />
        }
      } @else if (students.error(); as error) {
        <app-empty-state
          icon="error"
          heading="Không tải được danh sách học viên"
          [message]="error.message"
        >
          <button matButton="outlined" type="button" (click)="students.reload()">Thử lại</button>
        </app-empty-state>
      } @else {
        <app-loading />
      }
    </section>
  `,
  styles: `
    .search {
      width: calc(100% - 32px);
      max-width: 384px;
      margin: 0 16px 16px;
    }
    .view {
      margin-left: -10px;
      color: var(--app-primary);
    }
    @media (min-width: 640px) {
      .search {
        margin-inline: 20px;
      }
    }
  `,
})
export class StudentList {
  private readonly api = inject(ApiService);
  private readonly dialog = inject(MatDialog);

  protected readonly typed = new Subject<string>();
  protected readonly query = signal({ q: '', page: 1, limit: 20 });
  protected readonly students = rxResource({
    params: () => this.query(),
    stream: ({ params }) => this.api.get<Page<Student>>('/students', { params }),
  });
  private readonly catalog = catalogResource();

  constructor() {
    // Chờ ngừng gõ rồi mới tìm; từ khóa mới thì về trang 1
    this.typed
      .pipe(
        map((text) => text.trim()),
        debounceTime(300),
        distinctUntilChanged(),
        takeUntilDestroyed(),
      )
      .subscribe((q) => this.query.update((old) => ({ ...old, q, page: 1 })));
  }

  protected levelName(id: number | null): string {
    if (id === null || !this.catalog.hasValue()) return '—';
    return this.catalog.value().levels.find((l) => l.id === id)?.name ?? '—';
  }

  protected goToPage(page: number): void {
    this.query.update((old) => ({ ...old, page }));
  }

  protected add(): void {
    this.dialog
      .open<StudentForm, StudentFormData, boolean>(StudentForm, {
        ...DIALOG_SIZE,
        data: { catalog: this.catalog },
      })
      .afterClosed()
      .subscribe((saved) => saved && this.students.reload());
  }

  protected open(student: Student): void {
    this.dialog
      .open<StudentDialog, StudentDialogData>(StudentDialog, {
        ...DIALOG_SIZE,
        data: { id: student.id, catalog: this.catalog },
      })
      .componentInstance.changed.subscribe(() => this.students.reload());
  }
}
