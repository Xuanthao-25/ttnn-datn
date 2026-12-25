import {
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ApiError } from '../core/api-error';
import { ApiService } from '../core/api.service';
import { Registration, Student } from '../core/models';
import { EmptyState } from '../shared/empty-state';
import { SOURCE_LABELS, VnTimePipe } from '../shared/labels';
import { Loading } from '../shared/loading';
import { StatusBadge } from '../shared/status-badge';
import { TOAST } from '../shared/toast';

export type DialogMode = 'details' | 'confirm' | 'cancel';

export interface RegistrationDialogData {
  id: number;
  mode: DialogMode;
}

const TITLES: Record<DialogMode, string> = {
  details: 'Chi tiết phiếu giữ chỗ',
  confirm: 'Xác nhận phiếu giữ chỗ',
  cancel: 'Hủy phiếu giữ chỗ',
};

/** Chi tiết phiếu (API-34, SĐT từ API-24), xác nhận (API-36) và hủy (API-37). */
@Component({
  selector: 'app-registration-dialog',
  imports: [
    EmptyState,
    Loading,
    MatButton,
    MatDialogModule,
    MatFormFieldModule,
    MatIcon,
    MatIconButton,
    MatInput,
    ReactiveFormsModule,
    StatusBadge,
    VnTimePipe,
  ],
  template: `
    <header>
      <h2 mat-dialog-title>{{ title() }}</h2>
      <button
        matIconButton
        type="button"
        aria-label="Đóng hộp thoại"
        [disabled]="saving()"
        (click)="ref.close()"
      >
        <mat-icon>close</mat-icon>
      </button>
    </header>
    <mat-dialog-content>
      @if (registration.hasValue()) {
        @let r = registration.value();
        @if (error()) {
          <p class="alert" role="alert"><mat-icon class="icon-sm">info</mat-icon>{{ error() }}</p>
        }
        @if (mode() === 'details') {
          <div class="top">
            <strong>{{ r.code }}</strong>
            <app-status-badge [status]="r.status" />
          </div>
          <dl class="details">
            <div>
              <dt>Họ tên</dt>
              <dd>{{ r.contactFullName }}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{{ r.contactEmail || '—' }}</dd>
            </div>
            <div>
              <dt>Số điện thoại</dt>
              <dd>
                @if (student.hasValue()) {
                  {{ student.value().phone }}
                } @else if (student.error()) {
                  Không tải được
                  <button matButton type="button" (click)="student.reload()">Thử lại</button>
                } @else {
                  Đang tải…
                }
              </dd>
            </div>
            <div>
              <dt>Lớp</dt>
              <dd>{{ r.classCode }}</dd>
            </div>
            <div>
              <dt>Nguồn</dt>
              <dd>{{ sourceLabels[r.source] }}</dd>
            </div>
            <div>
              <dt>Thời điểm giữ chỗ</dt>
              <dd>{{ r.holdAt | vnTime }}</dd>
            </div>
            <div>
              <dt>Hạn giữ chỗ</dt>
              <dd>{{ r.expiresAt | vnTime }}</dd>
            </div>
            @if (r.confirmedAt) {
              <div>
                <dt>Thời điểm xác nhận</dt>
                <dd>{{ r.confirmedAt | vnTime }}</dd>
              </div>
            }
            @if (r.cancelledAt) {
              <div>
                <dt>Thời điểm hủy</dt>
                <dd>{{ r.cancelledAt | vnTime }}</dd>
              </div>
              <div>
                <dt>Lý do hủy</dt>
                <dd>{{ r.cancelReason || '—' }}</dd>
              </div>
            }
            <div>
              <dt>Ghi chú</dt>
              <dd>{{ r.note || '—' }}</dd>
            </div>
          </dl>
          @if (r.status === 'HOLD') {
            <div class="actions">
              <button matButton="outlined" type="button" (click)="show('cancel')">Hủy phiếu</button>
              <button matButton="filled" type="button" (click)="show('confirm')">Xác nhận</button>
            </div>
          }
        } @else {
          <form class="form" [formGroup]="form" (ngSubmit)="submit(r)">
            <p>
              Phiếu <strong>{{ r.code }}</strong> · {{ r.contactFullName }} · {{ r.classCode }}
            </p>
            <div class="field">
              <label for="note">{{
                mode() === 'confirm' ? 'Ghi chú (không bắt buộc)' : 'Lý do hủy *'
              }}</label>
              <mat-form-field>
                <textarea
                  #noteBox
                  matInput
                  id="note"
                  rows="3"
                  maxlength="255"
                  formControlName="note"
                  [readonly]="saving()"
                ></textarea>
                <mat-error>Vui lòng nhập lý do hủy.</mat-error>
              </mat-form-field>
            </div>
            <div class="actions">
              <button
                matButton="outlined"
                type="button"
                [disabled]="saving()"
                (click)="show('details')"
              >
                Quay lại
              </button>
              <button
                matButton="filled"
                type="submit"
                [class.danger]="mode() === 'cancel'"
                [disabled]="saving()"
                disabledInteractive
              >
                {{ saving() ? 'Đang lưu…' : mode() === 'confirm' ? 'Xác nhận' : 'Hủy phiếu' }}
              </button>
            </div>
          </form>
        }
      } @else if (registration.error(); as err) {
        <app-empty-state icon="error" heading="Không tải được phiếu" [message]="err.message">
          <button matButton="outlined" type="button" (click)="registration.reload()">
            Thử lại
          </button>
        </app-empty-state>
      } @else {
        <app-loading />
      }
    </mat-dialog-content>
  `,
  styles: `
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 8px 8px 20px;
      border-bottom: 1px solid var(--app-line);
    }
    h2 {
      padding: 0;
      font-weight: 700;
    }
    h2::before {
      display: none;
    }
    mat-dialog-content.mat-mdc-dialog-content {
      padding: 20px;
      letter-spacing: 0;
    }
    .alert {
      margin-bottom: 16px;
    }
    .top {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 16px;
      strong {
        color: var(--app-primary);
      }
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 16px;
    }
    .form .actions {
      margin-top: 0;
    }
  `,
})
export class RegistrationDialog {
  private readonly api = inject(ApiService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly data = inject<RegistrationDialogData>(MAT_DIALOG_DATA);
  protected readonly ref = inject<MatDialogRef<RegistrationDialog>>(MatDialogRef);
  private readonly noteBox = viewChild<ElementRef<HTMLTextAreaElement>>('noteBox');

  /** Phiếu đã đổi trạng thái, trang danh sách cần tải lại. */
  readonly changed = output<void>();

  protected readonly sourceLabels = SOURCE_LABELS;
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly note = new FormControl('', { nonNullable: true });
  protected readonly form = new FormGroup({ note: this.note });

  protected readonly registration = rxResource({
    stream: () => this.api.get<Registration>(`/registrations/${this.data.id}`),
  });
  private readonly studentId = computed(() =>
    this.registration.hasValue() ? this.registration.value().studentId : undefined,
  );
  protected readonly student = rxResource({
    params: () => this.studentId(),
    stream: ({ params: id }) => this.api.get<Student>(`/students/${id}`),
  });

  private readonly requested = signal(this.data.mode);
  /** Phiếu không còn giữ chỗ thì chỉ xem được, dù danh sách cũ vẫn hiện nút. */
  protected readonly mode = computed<DialogMode>(() =>
    this.registration.hasValue() && this.registration.value().status !== 'HOLD'
      ? 'details'
      : this.requested(),
  );
  protected readonly title = computed(() => TITLES[this.mode()]);

  constructor() {
    effect(() => this.noteBox()?.nativeElement.focus());
  }

  protected show(mode: DialogMode): void {
    this.note.reset();
    this.error.set('');
    this.requested.set(mode);
  }

  protected submit(registration: Registration): void {
    if (this.saving()) return;
    const confirming = this.mode() === 'confirm';
    const text = this.note.value.trim();
    if (!confirming && !text) {
      this.note.setErrors({ required: true });
      this.note.markAsTouched();
      return;
    }
    this.error.set('');
    this.setSaving(true);
    const url = `/registrations/${registration.id}`;
    const request = confirming
      ? this.api.post<Registration>(`${url}/confirm`, { note: text || null })
      : this.api.post<Registration>(`${url}/cancel`, { reason: text });
    request.subscribe({
      next: () => {
        this.changed.emit();
        this.snackBar.open(
          confirming ? 'Đã xác nhận phiếu giữ chỗ.' : 'Đã hủy phiếu giữ chỗ.',
          undefined,
          TOAST,
        );
        this.ref.close();
      },
      error: (err: ApiError) => {
        this.setSaving(false);
        this.error.set(
          err.code === 'INVALID_STATUS_TRANSITION'
            ? 'Phiếu không còn ở trạng thái đang giữ chỗ nên không xử lý được.'
            : err.message,
        );
        // Phiếu vừa hết hạn hoặc đã được người khác xử lý: tải lại trạng thái mới
        if (err.status === 409) {
          this.registration.reload();
          this.changed.emit();
        }
      },
    });
  }

  /** Đang lưu thì không cho đóng bằng Esc hay bấm ra ngoài, để không mất kết quả. */
  private setSaving(saving: boolean): void {
    this.saving.set(saving);
    this.ref.disableClose = saving;
  }
}
