import { DatePipe } from '@angular/common';
import { Component, computed, inject, output } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { ApiService } from '../core/api.service';
import { Registration, StudentProfile } from '../core/models';
import { DIALOG_SIZE, DialogFrame } from '../shared/dialog-frame';
import { EmptyState } from '../shared/empty-state';
import { Loading } from '../shared/loading';
import { openRegistration } from './registration-dialog';
import { RegistrationTable } from './registration-table';
import { StudentForm, StudentFormData } from './student-form';

export interface StudentDialogData extends StudentFormData {
  id: number;
}

/** Hồ sơ học viên kèm lịch sử phiếu (API-24). */
@Component({
  selector: 'app-student-dialog',
  imports: [DatePipe, DialogFrame, EmptyState, Loading, MatButton, MatIcon, RegistrationTable],
  template: `
    <app-dialog-frame heading="Hồ sơ học viên">
      @if (student.hasValue()) {
        @let s = student.value();
        <dl class="details">
          <div>
            <dt>Họ tên</dt>
            <dd>{{ s.fullName }}</dd>
          </div>
          <div>
            <dt>Số điện thoại</dt>
            <dd>{{ s.phone }}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{{ s.email || '—' }}</dd>
          </div>
          <div>
            <dt>Trình độ</dt>
            <dd>{{ level() }}</dd>
          </div>
          <div>
            <dt>Mục tiêu học</dt>
            <dd>{{ s.goal || '—' }}</dd>
          </div>
          <div>
            <dt>Lịch rảnh</dt>
            <dd>{{ s.availabilityNote || '—' }}</dd>
          </div>
          <div>
            <dt>Ngày tạo</dt>
            <dd>{{ s.createdAt | date: 'dd/MM/yyyy' : '+0700' }}</dd>
          </div>
        </dl>
        <div class="actions">
          <button matButton="outlined" type="button" (click)="edit(s)">
            <mat-icon>edit</mat-icon>Sửa hồ sơ
          </button>
        </div>
        <section class="card" aria-labelledby="history-title">
          <h3 id="history-title">Lịch sử phiếu ({{ s.registrations.length }})</h3>
          <app-registration-table
            column="class"
            emptyText="Học viên chưa có phiếu nào."
            [items]="s.registrations"
            (opened)="openRegistration($event)"
          />
        </section>
      } @else if (student.error(); as err) {
        <app-empty-state icon="error" heading="Không tải được hồ sơ" [message]="err.message">
          <button matButton="outlined" type="button" (click)="student.reload()">Thử lại</button>
        </app-empty-state>
      } @else {
        <app-loading />
      }
    </app-dialog-frame>
  `,
  styles: `
    .actions {
      display: flex;
      justify-content: flex-end;
      margin: 16px 0;
    }
    section {
      overflow: hidden;
    }
    h3 {
      padding: 12px 16px;
      font-size: 16px;
      font-weight: 700;
    }
  `,
})
export class StudentDialog {
  private readonly api = inject(ApiService);
  private readonly dialog = inject(MatDialog);
  private readonly data = inject<StudentDialogData>(MAT_DIALOG_DATA);

  /** Hồ sơ đã sửa, trang danh sách cần tải lại. */
  readonly changed = output<void>();

  protected readonly student = rxResource({
    stream: () => this.api.get<StudentProfile>(`/students/${this.data.id}`),
  });
  protected readonly level = computed(() => {
    const { catalog } = this.data;
    if (!this.student.hasValue() || !catalog.hasValue()) return '—';
    const id = this.student.value().declaredLevelId;
    return catalog.value().levels.find((l) => l.id === id)?.name ?? '—';
  });

  protected edit(student: StudentProfile): void {
    this.dialog
      .open<StudentForm, StudentFormData, boolean>(StudentForm, {
        ...DIALOG_SIZE,
        data: { item: student, catalog: this.data.catalog },
      })
      .afterClosed()
      .subscribe((saved) => {
        if (!saved) return;
        this.student.reload();
        this.changed.emit();
      });
  }

  protected openRegistration(registration: Registration): void {
    openRegistration(this.dialog, { id: registration.id, mode: 'details' }, () =>
      this.student.reload(),
    );
  }
}
