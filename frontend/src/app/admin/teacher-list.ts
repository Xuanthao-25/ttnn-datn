import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Language, Page, Teacher } from '../core/models';
import { DIALOG_SIZE } from '../shared/dialog-frame';
import { EmptyState } from '../shared/empty-state';
import { Loading } from '../shared/loading';
import { PageHeader } from '../shared/page-header';
import { Pagination } from '../shared/pagination';
import { StatusBadge } from '../shared/status-badge';
import { TeacherDialog, TeacherDialogData, languageNames } from './teacher-dialog';
import { TeacherForm, TeacherFormData } from './teacher-form';

/** Giáo viên (API-14). NV chỉ xem. */
@Component({
  selector: 'app-teacher-list',
  imports: [
    EmptyState,
    Loading,
    MatButton,
    MatIcon,
    MatIconButton,
    PageHeader,
    Pagination,
    StatusBadge,
  ],
  template: `
    <app-page-header heading="Giáo viên" description="Đội ngũ giáo viên và ngôn ngữ giảng dạy.">
      @if (isAdmin()) {
        <button
          matButton="filled"
          type="button"
          [disabled]="!languages.hasValue()"
          (click)="edit()"
        >
          <mat-icon>add</mat-icon>Thêm giáo viên
        </button>
      }
    </app-page-header>

    <section class="card list" aria-labelledby="list-title">
      <h2 id="list-title">
        Danh sách giáo viên
        @if (teachers.hasValue()) {
          <span class="count" role="status">{{ teachers.value().meta.total }} giáo viên</span>
        }
      </h2>
      @if (error(); as err) {
        <app-empty-state
          icon="error"
          heading="Không tải được danh sách giáo viên"
          [message]="err.message"
        >
          <button matButton="outlined" type="button" (click)="retry()">Thử lại</button>
        </app-empty-state>
      } @else if (teachers.hasValue() && languages.hasValue()) {
        @let result = teachers.value();
        @if (result.items.length) {
          <table class="data-table">
            <thead>
              <tr>
                <th scope="col">Họ tên</th>
                <th scope="col">Ngôn ngữ dạy</th>
                <th scope="col">Số điện thoại</th>
                <th scope="col">Email</th>
                <th scope="col">Trạng thái</th>
                @if (isAdmin()) {
                  <th scope="col">Thao tác</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (t of result.items; track t.id) {
                <tr>
                  <td data-label="Họ tên">
                    <button type="button" class="link" (click)="open(t)">{{ t.fullName }}</button>
                  </td>
                  <td data-label="Ngôn ngữ dạy">
                    <span>{{ languageNames(t, languages.value()) }}</span>
                  </td>
                  <td data-label="Số điện thoại">
                    <span class="muted">{{ t.phone || '—' }}</span>
                  </td>
                  <td data-label="Email">
                    <span class="muted">{{ t.email || '—' }}</span>
                  </td>
                  <td data-label="Trạng thái">
                    <app-status-badge
                      [status]="t.isActive ? 'TEACHER_ACTIVE' : 'TEACHER_INACTIVE'"
                    />
                  </td>
                  @if (isAdmin()) {
                    <td data-label="Thao tác">
                      <button
                        matIconButton
                        type="button"
                        class="edit"
                        title="Sửa"
                        [attr.aria-label]="'Sửa ' + t.fullName"
                        (click)="edit(t)"
                      >
                        <mat-icon>edit</mat-icon>
                      </button>
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
          <app-pagination [meta]="result.meta" unit="giáo viên" (pageChange)="page.set($event)" />
        } @else {
          <app-empty-state heading="Chưa có giáo viên nào" />
        }
      } @else {
        <app-loading />
      }
    </section>
  `,
  styles: `
    .edit {
      margin-left: -10px;
      color: var(--app-primary);
    }
  `,
})
export class TeacherList {
  private readonly api = inject(ApiService);
  private readonly dialog = inject(MatDialog);
  protected readonly isAdmin = inject(AuthService).isAdmin;

  protected readonly page = signal(1);
  protected readonly teachers = rxResource({
    params: () => ({ page: this.page(), limit: 20 }),
    stream: ({ params }) => this.api.get<Page<Teacher>>('/teachers', { params }),
  });
  protected readonly languages = rxResource({
    stream: () => this.api.get<Language[]>('/languages'),
  });
  protected readonly error = computed(() => this.teachers.error() ?? this.languages.error());
  protected readonly languageNames = languageNames;

  /** Không truyền giáo viên thì là thêm mới. */
  protected edit(item?: Teacher): void {
    this.dialog
      .open<TeacherForm, TeacherFormData, Teacher>(TeacherForm, {
        ...DIALOG_SIZE,
        data: { item, languages: this.languages.value()! },
      })
      .afterClosed()
      .subscribe((saved) => saved && this.teachers.reload());
  }

  protected open(item: Teacher): void {
    this.dialog
      .open<TeacherDialog, TeacherDialogData>(TeacherDialog, {
        ...DIALOG_SIZE,
        data: { item, languages: this.languages.value()! },
      })
      .componentInstance.changed.subscribe(() => this.teachers.reload());
  }

  protected retry(): void {
    if (this.teachers.error()) this.teachers.reload();
    if (this.languages.error()) this.languages.reload();
  }
}
