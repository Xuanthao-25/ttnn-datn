import { Component, inject, signal, viewChild } from '@angular/core';
import {
  AbstractControl,
  FormGroupDirective,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { ErrorStateMatcher } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ApiError } from '../core/api-error';
import { AuthService } from '../core/auth.service';
import { PageHeader } from '../shared/page-header';

const samePassword = (group: AbstractControl): ValidationErrors | null =>
  group.get('newPassword')?.value === group.get('repeat')?.value ? null : { mismatch: true };

@Component({
  selector: 'app-change-password',
  imports: [MatButton, MatFormFieldModule, MatIcon, MatInput, PageHeader, ReactiveFormsModule],
  template: `
    <app-page-header
      heading="Đổi mật khẩu"
      description="Cập nhật mật khẩu cho tài khoản hiện tại."
    />
    <section class="card">
      <form class="form" [formGroup]="form" (ngSubmit)="submit()">
        <div class="field">
          <label for="current">Mật khẩu hiện tại</label>
          <mat-form-field>
            <input
              matInput
              id="current"
              type="password"
              formControlName="currentPassword"
              autocomplete="current-password"
            />
            <mat-error>{{
              form.controls.currentPassword.hasError('server')
                ? 'Mật khẩu hiện tại không đúng.'
                : 'Vui lòng nhập mật khẩu hiện tại.'
            }}</mat-error>
          </mat-form-field>
        </div>
        <div class="field">
          <label for="new">Mật khẩu mới (ít nhất 8 ký tự)</label>
          <mat-form-field>
            <input
              matInput
              id="new"
              type="password"
              formControlName="newPassword"
              autocomplete="new-password"
            />
            <mat-error>Mật khẩu mới phải có ít nhất 8 ký tự.</mat-error>
          </mat-form-field>
        </div>
        <div class="field">
          <label for="repeat">Nhập lại mật khẩu mới</label>
          <mat-form-field>
            <input
              matInput
              id="repeat"
              type="password"
              formControlName="repeat"
              autocomplete="new-password"
              [errorStateMatcher]="repeatMatcher"
            />
            <mat-error>Mật khẩu nhập lại không khớp.</mat-error>
          </mat-form-field>
        </div>
        @if (error()) {
          <p class="alert" role="alert"><mat-icon class="icon-sm">info</mat-icon>{{ error() }}</p>
        }
        <button matButton="filled" type="submit" [disabled]="saving()" disabledInteractive>
          {{ saving() ? 'Đang lưu…' : 'Đổi mật khẩu' }}
        </button>
      </form>
    </section>
  `,
  styles: `
    section {
      max-width: 576px;
      padding: 20px;
    }
    button {
      justify-self: end;
    }
  `,
})
export class ChangePassword {
  private readonly auth = inject(AuthService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly formDirective = viewChild.required(FormGroupDirective);

  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      currentPassword: ['', Validators.required],
      newPassword: ['', [Validators.required, Validators.minLength(8)]],
      repeat: [''],
    },
    { validators: samePassword },
  );
  /** Lỗi không khớp nằm ở cả nhóm, nên ô nhập lại cần quy tắc riêng để hiện lỗi. */
  protected readonly repeatMatcher: ErrorStateMatcher = {
    isErrorState: (control, form) =>
      this.form.hasError('mismatch') && !!(control?.touched || form?.submitted),
  };

  protected submit(): void {
    if (this.saving() || this.form.invalid) return;
    this.error.set('');
    this.saving.set(true);
    const { currentPassword, newPassword } = this.form.getRawValue();
    this.auth.changePassword(currentPassword, newPassword).subscribe({
      next: () => {
        this.saving.set(false);
        this.formDirective().resetForm();
        this.snackBar.open('Đã đổi mật khẩu.', undefined, {
          duration: 3400,
          horizontalPosition: 'end',
        });
      },
      error: (err: ApiError) => {
        this.saving.set(false);
        if (err.fields.includes('currentPassword')) {
          this.form.controls.currentPassword.setErrors({ server: true });
        } else {
          this.error.set(err.message);
        }
      },
    });
  }
}
