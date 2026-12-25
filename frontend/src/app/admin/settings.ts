import { Component, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { map, tap } from 'rxjs';
import { ApiError } from '../core/api-error';
import { ApiService } from '../core/api.service';
import { Setting } from '../core/models';
import { EmptyState } from '../shared/empty-state';
import { Loading } from '../shared/loading';
import { PageHeader } from '../shared/page-header';
import { clearServerErrors, showServerErrors } from '../shared/server-errors';
import { TOAST } from '../shared/toast';

const HOLD_HOURS = 'hold_hours';

/** Cấu hình thời hạn giữ chỗ (API-44, API-45), chỉ QTV. */
@Component({
  selector: 'app-settings',
  imports: [
    EmptyState,
    Loading,
    MatButton,
    MatFormFieldModule,
    MatIcon,
    MatInput,
    PageHeader,
    ReactiveFormsModule,
  ],
  template: `
    <app-page-header
      heading="Cấu hình"
      description="Thiết lập thời hạn giữ chỗ mặc định của trung tâm."
    />
    @if (saved.hasValue()) {
      <section class="card">
        <form class="form" [formGroup]="form" (ngSubmit)="submit()">
          <h2>Thiết lập giữ chỗ</h2>
          <div class="field">
            <label for="hold-hours">Thời hạn giữ chỗ (giờ)</label>
            <mat-form-field>
              <input
                matInput
                id="hold-hours"
                type="number"
                min="1"
                max="168"
                step="1"
                formControlName="value"
              />
              <mat-hint>Chỉ áp dụng cho phiếu tạo mới.</mat-hint>
              <mat-error>{{
                form.controls.value.getError('server') ??
                  'Thời hạn giữ chỗ phải là số nguyên từ 1 đến 168 giờ.'
              }}</mat-error>
            </mat-form-field>
          </div>
          @if (error()) {
            <p class="alert" role="alert">
              <mat-icon class="icon-sm">error</mat-icon>{{ error() }}
            </p>
          }
          <button matButton="filled" type="submit" [disabled]="saving()" disabledInteractive>
            {{ saving() ? 'Đang lưu…' : 'Lưu' }}
          </button>
        </form>
      </section>
    } @else if (saved.error(); as err) {
      <app-empty-state icon="error" heading="Không tải được cấu hình" [message]="err.message">
        <button matButton="outlined" type="button" (click)="saved.reload()">Thử lại</button>
      </app-empty-state>
    } @else {
      <app-loading />
    }
  `,
  styles: `
    section {
      max-width: 576px;
      padding: 20px;
    }
    h2 {
      font-size: 18px;
      font-weight: 700;
    }
    button[type='submit'] {
      justify-self: end;
    }
  `,
})
export class Settings {
  private readonly api = inject(ApiService);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({
    // Ô kiểu số trả về number, hoặc null khi để trống
    value: [
      null as number | null,
      [Validators.required, Validators.min(1), Validators.max(168), Validators.pattern(/^\d+$/)],
    ],
  });
  protected readonly saved = rxResource({
    stream: () =>
      this.api.get<Setting[]>('/settings').pipe(
        map((settings) => {
          const setting = settings.find((s) => s.key === HOLD_HOURS);
          if (!setting) throw new Error('Hệ thống chưa có cấu hình thời hạn giữ chỗ.');
          return Number(setting.value);
        }),
        tap((value) => this.form.reset({ value })),
      ),
  });

  constructor() {
    this.form.valueChanges.subscribe(() => {
      this.error.set('');
      clearServerErrors(this.form);
    });
  }

  protected submit(): void {
    if (this.saving()) return;
    this.error.set('');
    clearServerErrors(this.form);
    if (this.form.invalid) return;
    this.saving.set(true);
    const value = String(this.form.getRawValue().value); // đặc tả: value là chuỗi
    this.api.put<Setting>(`/settings/${HOLD_HOURS}`, { value }).subscribe({
      next: () => {
        this.saving.set(false);
        this.snackBar.open('Đã lưu cấu hình.', undefined, TOAST);
      },
      error: (err: ApiError) => {
        this.saving.set(false);
        this.error.set(showServerErrors(this.form, err));
      },
    });
  }
}
