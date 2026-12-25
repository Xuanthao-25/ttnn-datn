import { Component, computed, inject, output, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ApiError } from '../core/api-error';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Catalog, courseTerms } from '../core/catalog';
import { Course } from '../core/models';
import { DIALOG_SIZE, DialogFrame } from '../shared/dialog-frame';
import { EmptyState } from '../shared/empty-state';
import { VndPipe } from '../shared/labels';
import { Loading } from '../shared/loading';
import { StatusBadge } from '../shared/status-badge';
import { TOAST } from '../shared/toast';
import { CourseForm, CourseFormData } from './course-form';

export interface CourseDialogData {
  id: number;
  name: string;
  catalog: Catalog;
}

/** Chi tiết khóa học (API-11). QTV sửa và ẩn hoặc hiện khóa (API-13); NV chỉ xem. */
@Component({
  selector: 'app-course-dialog',
  imports: [DialogFrame, EmptyState, Loading, MatButton, MatIcon, StatusBadge, VndPipe],
  template: `
    <app-dialog-frame
      [heading]="course.hasValue() ? course.value().name : data.name"
      [busy]="saving()"
    >
      @if (course.hasValue()) {
        @let c = course.value();
        <dl class="details">
          <div>
            <dt>Mã khóa</dt>
            <dd>{{ c.code }}</dd>
          </div>
          <div>
            <dt>Ngôn ngữ</dt>
            <dd>{{ terms()?.language?.name ?? '—' }}</dd>
          </div>
          <div>
            <dt>Chương trình</dt>
            <dd>{{ terms()?.program?.name ?? '—' }}</dd>
          </div>
          <div>
            <dt>Trình độ</dt>
            <dd>{{ terms()?.level?.name ?? '—' }}</dd>
          </div>
          <div>
            <dt>Học phí</dt>
            <dd>{{ c.tuitionFee | vnd }}</dd>
          </div>
          <div>
            <dt>Số buổi</dt>
            <dd>{{ c.totalSessions }}</dd>
          </div>
          <div>
            <dt>Số phút mỗi buổi</dt>
            <dd>{{ c.sessionMinutes }}</dd>
          </div>
          <div>
            <dt>Trạng thái</dt>
            <dd><app-status-badge [status]="c.isActive ? 'COURSE_VISIBLE' : 'COURSE_HIDDEN'" /></dd>
          </div>
          <div class="wide">
            <dt>Mô tả</dt>
            <dd>{{ c.description || '—' }}</dd>
          </div>
        </dl>
        @if (error()) {
          <p class="alert" role="alert"><mat-icon class="icon-sm">error</mat-icon>{{ error() }}</p>
        }
        @if (isAdmin()) {
          <div class="actions">
            <button matButton="outlined" type="button" [disabled]="saving()" (click)="toggle(c)">
              {{ c.isActive ? 'Ẩn khóa học' : 'Hiện khóa học' }}
            </button>
            <button matButton="outlined" type="button" [disabled]="saving()" (click)="edit(c)">
              <mat-icon>edit</mat-icon>Sửa khóa học
            </button>
          </div>
        }
      } @else if (course.error(); as err) {
        <app-empty-state icon="error" heading="Không tải được khóa học" [message]="err.message">
          <button matButton="outlined" type="button" (click)="course.reload()">Thử lại</button>
        </app-empty-state>
      } @else {
        <app-loading />
      }
    </app-dialog-frame>
  `,
  styles: `
    .wide {
      grid-column: 1 / -1;
      white-space: pre-line;
    }
    .alert {
      margin-top: 16px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 16px;
    }
  `,
})
export class CourseDialog {
  private readonly api = inject(ApiService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly ref = inject<MatDialogRef<CourseDialog>>(MatDialogRef);
  protected readonly data = inject<CourseDialogData>(MAT_DIALOG_DATA);
  protected readonly isAdmin = inject(AuthService).isAdmin;

  /** Khóa đã đổi, trang danh sách cần tải lại. */
  readonly changed = output<void>();

  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly course = rxResource({
    stream: () => this.api.get<Course>(`/courses/${this.data.id}`),
  });
  protected readonly terms = computed(() =>
    this.course.hasValue() ? courseTerms(this.course.value(), this.data.catalog) : null,
  );

  protected edit(item: Course): void {
    this.error.set('');
    this.dialog
      .open<CourseForm, CourseFormData, Course>(CourseForm, {
        ...DIALOG_SIZE,
        data: { item, catalog: this.data.catalog },
      })
      .afterClosed()
      .subscribe((saved) => saved && this.refresh());
  }

  protected toggle(item: Course): void {
    if (this.saving()) return;
    this.error.set('');
    this.setSaving(true);
    const isActive = !item.isActive;
    this.api.patch<Course>(`/courses/${item.id}`, { isActive }).subscribe({
      next: () => {
        this.setSaving(false);
        this.snackBar.open(isActive ? 'Đã hiện khóa học.' : 'Đã ẩn khóa học.', undefined, TOAST);
        this.refresh();
      },
      error: (err: ApiError) => {
        this.setSaving(false);
        this.error.set(err.message);
      },
    });
  }

  private refresh(): void {
    this.course.reload();
    this.changed.emit();
  }

  private setSaving(saving: boolean): void {
    this.saving.set(saving);
    this.ref.disableClose = saving;
  }
}
