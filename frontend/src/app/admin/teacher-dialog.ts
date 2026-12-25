import { Component, computed, inject, output, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { AuthService } from '../core/auth.service';
import { Language, Teacher } from '../core/models';
import { DIALOG_SIZE, DialogFrame } from '../shared/dialog-frame';
import { StatusBadge } from '../shared/status-badge';
import { TeacherForm, TeacherFormData } from './teacher-form';

export interface TeacherDialogData {
  item: Teacher;
  languages: Language[];
}

/** Tên các ngôn ngữ giáo viên dạy, theo thứ tự danh mục. */
export const languageNames = (teacher: Teacher, languages: Language[]): string =>
  languages
    .filter((l) => teacher.languageIds.includes(l.id))
    .map((l) => l.name)
    .join(', ') || '—';

/** Chi tiết giáo viên. API không có đường xem một giáo viên nên dùng dữ liệu của danh sách (API-14). */
@Component({
  selector: 'app-teacher-dialog',
  imports: [DialogFrame, MatButton, MatIcon, StatusBadge],
  template: `
    @let t = teacher();
    <app-dialog-frame [heading]="t.fullName">
      <dl class="details">
        <div>
          <dt>Số điện thoại</dt>
          <dd>{{ t.phone || '—' }}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd>{{ t.email || '—' }}</dd>
        </div>
        <div>
          <dt>Ngôn ngữ dạy</dt>
          <dd>{{ languages() }}</dd>
        </div>
        <div>
          <dt>Trạng thái</dt>
          <dd>
            <app-status-badge [status]="t.isActive ? 'TEACHER_ACTIVE' : 'TEACHER_INACTIVE'" />
          </dd>
        </div>
        <div class="wide">
          <dt>Giới thiệu</dt>
          <dd>{{ t.bio || '—' }}</dd>
        </div>
      </dl>
      @if (isAdmin()) {
        <div class="actions">
          <button matButton="outlined" type="button" (click)="edit()">
            <mat-icon>edit</mat-icon>Sửa giáo viên
          </button>
        </div>
      }
    </app-dialog-frame>
  `,
  styles: `
    .wide {
      grid-column: 1 / -1;
      white-space: pre-line;
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      margin-top: 16px;
    }
  `,
})
export class TeacherDialog {
  private readonly dialog = inject(MatDialog);
  private readonly data = inject<TeacherDialogData>(MAT_DIALOG_DATA);
  protected readonly isAdmin = inject(AuthService).isAdmin;

  /** Giáo viên đã sửa, trang danh sách cần tải lại. */
  readonly changed = output<void>();

  protected readonly teacher = signal(this.data.item);
  protected readonly languages = computed(() => languageNames(this.teacher(), this.data.languages));

  protected edit(): void {
    this.dialog
      .open<TeacherForm, TeacherFormData, Teacher>(TeacherForm, {
        ...DIALOG_SIZE,
        data: { item: this.teacher(), languages: this.data.languages },
      })
      .afterClosed()
      .subscribe((saved) => {
        if (!saved) return;
        this.teacher.set(saved);
        this.changed.emit();
      });
  }
}
