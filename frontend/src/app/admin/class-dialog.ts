import { DatePipe } from '@angular/common';
import { Component, computed, inject, output, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ApiError } from '../core/api-error';
import { ApiService } from '../core/api.service';
import { ClassItem, ClassStatus, Page, Registration } from '../core/models';
import { DIALOG_SIZE, DialogFrame } from '../shared/dialog-frame';
import { EmptyState } from '../shared/empty-state';
import { FilterSelect } from '../shared/filter-select';
import { MODE_LABELS } from '../shared/labels';
import { Loading } from '../shared/loading';
import { Pagination } from '../shared/pagination';
import { StatusBadge, classBadge, statusLabel } from '../shared/status-badge';
import { stepBackWhenEmpty } from '../shared/step-back';
import { TOAST } from '../shared/toast';
import { WeeklySchedule } from '../shared/weekly-schedule';
import { ClassForm, ClassFormData } from './class-form';
import { ClassLookups, courseName, teacherName } from './class-lookups';
import { openRegistration } from './registration-dialog';
import { RegistrationTable } from './registration-table';

export interface ClassDialogData {
  id: number;
  code: string;
  lookups: ClassLookups;
}

/** Các bước chuyển trạng thái Backend cho phép (API-21). */
const TRANSITIONS: Record<ClassStatus, { to: ClassStatus; label: string }[]> = {
  UPCOMING: [
    { to: 'CLOSED', label: 'Đóng lớp' },
    { to: 'OPEN', label: 'Mở lớp' },
  ],
  OPEN: [{ to: 'CLOSED', label: 'Đóng lớp' }],
  CLOSED: [{ to: 'OPEN', label: 'Mở lại' }],
};

/** Chi tiết lớp (API-18), đổi trạng thái (API-21) và phiếu của lớp (API-22). */
@Component({
  selector: 'app-class-dialog',
  imports: [
    DatePipe,
    DialogFrame,
    EmptyState,
    FilterSelect,
    Loading,
    MatButton,
    MatIcon,
    Pagination,
    RegistrationTable,
    StatusBadge,
    WeeklySchedule,
  ],
  template: `
    <app-dialog-frame
      [heading]="'Lớp ' + (item.hasValue() ? item.value().code : data.code)"
      [busy]="saving()"
    >
      @if (item.hasValue()) {
        @let c = item.value();
        <dl class="details">
          <div>
            <dt>Khóa học</dt>
            <dd>{{ courseName(data.lookups, c.courseId) }}</dd>
          </div>
          <div>
            <dt>Giáo viên</dt>
            <dd>{{ teacherName(data.lookups, c.teacherId) }}</dd>
          </div>
          <div>
            <dt>Hình thức</dt>
            <dd>{{ modeLabels[c.mode] }}</dd>
          </div>
          <div>
            <dt>Cơ sở</dt>
            <dd>{{ c.campus || '—' }}</dd>
          </div>
          <div>
            <dt>Khai giảng</dt>
            <dd>{{ c.startDate | date: 'dd/MM/yyyy' }}</dd>
          </div>
          <div>
            <dt>Đã chiếm / Sĩ số</dt>
            <dd>{{ c.occupiedSeats }}/{{ c.maxStudents }}</dd>
          </div>
          <div>
            <dt>Trạng thái</dt>
            <dd><app-status-badge [status]="classBadge(c.status, c.isFull)" /></dd>
          </div>
        </dl>
        <app-weekly-schedule [schedules]="c.schedules" />
        @if (error()) {
          <p class="alert" role="alert"><mat-icon class="icon-sm">info</mat-icon>{{ error() }}</p>
        }
        <div class="actions">
          <button matButton="outlined" type="button" [disabled]="saving()" (click)="edit(c)">
            <mat-icon>edit</mat-icon>Sửa lớp
          </button>
          @for (step of transitions[c.status]; track step.to) {
            <button
              [matButton]="step.to === 'OPEN' ? 'filled' : 'outlined'"
              type="button"
              [disabled]="saving()"
              disabledInteractive
              (click)="changeStatus(step.to)"
            >
              {{ step.label }}
            </button>
          }
        </div>
      } @else if (item.error(); as err) {
        <app-empty-state icon="error" heading="Không tải được lớp" [message]="err.message">
          <button matButton="outlined" type="button" (click)="item.reload()">Thử lại</button>
        </app-empty-state>
      } @else {
        <app-loading />
      }

      <section class="card history" aria-labelledby="history-title">
        <div class="history-head">
          <h3 id="history-title">Phiếu của lớp</h3>
          <app-filter-select
            label="Trạng thái"
            allLabel="Tất cả trạng thái"
            [options]="statusOptions"
            [value]="status() ?? undefined"
            (valueChange)="filter($event)"
          />
        </div>
        @if (registrations.hasValue()) {
          @let result = registrations.value();
          <app-registration-table
            column="student"
            [items]="result.items"
            [emptyText]="status() ? 'Không có phiếu ở trạng thái này.' : 'Lớp chưa có phiếu nào.'"
            (opened)="openRegistration($event)"
          />
          @if (result.meta.total > result.meta.limit) {
            <app-pagination [meta]="result.meta" unit="phiếu" (pageChange)="page.set($event)" />
          }
        } @else if (registrations.error(); as err) {
          <p class="failed" role="alert">
            Không tải được phiếu của lớp. {{ err.message }}
            <button matButton type="button" (click)="registrations.reload()">Thử lại</button>
          </p>
        } @else {
          <app-loading />
        }
      </section>
    </app-dialog-frame>
  `,
  styles: `
    app-weekly-schedule,
    .alert {
      margin-top: 12px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 16px;
    }
    .history {
      margin-top: 20px;
      overflow: hidden;
    }
    .history-head {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 8px;
      padding: 12px 16px;
    }
    h3 {
      font-size: 16px;
      font-weight: 700;
    }
    app-pagination,
    .failed {
      padding: 8px 16px;
      border-top: 1px solid var(--app-line);
    }
    .failed {
      color: var(--app-error);
    }
  `,
})
export class ClassDialog {
  private readonly api = inject(ApiService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly ref = inject<MatDialogRef<ClassDialog>>(MatDialogRef);
  protected readonly data = inject<ClassDialogData>(MAT_DIALOG_DATA);

  /** Lớp hoặc phiếu của lớp đã đổi, trang danh sách cần tải lại. */
  readonly changed = output<void>();

  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly status = signal<string | null>(null);
  protected readonly page = signal(1);

  protected readonly item = rxResource({
    stream: () => this.api.get<ClassItem>(`/classes/${this.data.id}`),
  });
  protected readonly registrations = rxResource({
    params: computed(() => ({ status: this.status(), page: this.page(), limit: 5 })),
    stream: ({ params }) =>
      this.api.get<Page<Registration>>(`/classes/${this.data.id}/registrations`, { params }),
  });

  protected readonly transitions = TRANSITIONS;
  protected readonly modeLabels = MODE_LABELS;
  protected readonly classBadge = classBadge;
  protected readonly courseName = courseName;
  protected readonly teacherName = teacherName;
  protected readonly statusOptions = (['HOLD', 'CONFIRMED', 'CANCELLED', 'EXPIRED'] as const).map(
    (value) => ({ value, label: statusLabel(value) }),
  );

  constructor() {
    stepBackWhenEmpty(this.registrations, (page) => this.page.set(page));
  }

  protected filter(status: string | null): void {
    this.status.set(status);
    this.page.set(1);
  }

  protected edit(item: ClassItem): void {
    this.error.set('');
    this.dialog
      .open<ClassForm, ClassFormData, boolean>(ClassForm, {
        ...DIALOG_SIZE,
        data: { item, lookups: this.data.lookups },
      })
      .afterClosed()
      .subscribe((saved) => {
        if (saved) this.refresh();
      });
  }

  protected changeStatus(status: ClassStatus): void {
    if (this.saving()) return;
    this.error.set('');
    this.setSaving(true);
    this.api.patch<ClassItem>(`/classes/${this.data.id}/status`, { status }).subscribe({
      next: () => {
        this.setSaving(false);
        this.snackBar.open(status === 'OPEN' ? 'Đã mở lớp.' : 'Đã đóng lớp.', undefined, TOAST);
        this.refresh();
      },
      error: (err: ApiError) => {
        this.setSaving(false);
        // Không có fields nghĩa là lớp đã bị người khác đổi trạng thái: tải lại để hiện đúng nút
        const stale = err.code === 'INVALID_STATUS_TRANSITION' && !err.fields.length;
        this.error.set(stale ? 'Trạng thái lớp vừa được thay đổi, vui lòng xem lại.' : err.message);
        if (stale) this.refresh();
      },
    });
  }

  protected openRegistration(registration: Registration): void {
    openRegistration(this.dialog, { id: registration.id, mode: 'details' }, () => {
      this.registrations.reload();
      this.refresh(); // số chỗ đã chiếm đổi theo
    });
  }

  private refresh(): void {
    this.item.reload();
    this.changed.emit();
  }

  private setSaving(saving: boolean): void {
    this.saving.set(saving);
    this.ref.disableClose = saving;
  }
}
