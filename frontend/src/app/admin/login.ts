import { Component, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { ApiError } from '../core/api-error';
import { AuthService } from '../core/auth.service';
import { LOGIN_REASONS, LoginReason, isAdminUrl } from '../core/login-redirect';

@Component({
  selector: 'app-login',
  imports: [MatButton, MatFormFieldModule, MatIcon, MatInput, ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Lấy từ query của địa chỉ. */
  readonly returnUrl = input<string>();
  readonly lyDo = input<string>();

  protected readonly loading = signal(false);
  private readonly submitted = signal(false);
  private readonly error = signal('');
  /** Trước lần gửi đầu tiên thì hiện lý do bị đưa về trang này, nếu có. */
  protected readonly message = computed(() =>
    this.submitted() ? this.error() : (LOGIN_REASONS[this.lyDo() as LoginReason] ?? ''),
  );

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected submit(): void {
    if (this.loading() || this.form.invalid) return;
    this.submitted.set(true);
    this.error.set('');
    this.loading.set(true);
    const { email, password } = this.form.getRawValue();
    this.auth.login(email.trim(), password).subscribe({
      next: () => {
        const target = this.returnUrl();
        void this.router.navigateByUrl(isAdminUrl(target) ? target : '/quan-tri');
      },
      error: (err: ApiError) => {
        this.loading.set(false);
        if (err.fields.includes('email')) this.form.controls.email.setErrors({ server: true });
        else this.error.set(err.message);
      },
    });
  }
}
