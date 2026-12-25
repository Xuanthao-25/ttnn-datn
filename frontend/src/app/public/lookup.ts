import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { ApiError } from '../core/api-error';
import { ApiService } from '../core/api.service';
import { LookupResult } from '../core/models';
import { StatusBadge } from '../shared/status-badge';
import { Hero } from './hero';

const normalizeCode = (value: string) => value.trim().toUpperCase();
/** API chỉ nhận chữ số, nên bỏ khoảng trắng, dấu chấm và gạch ngang người dùng gõ thêm. */
const normalizePhone = (value: string) => value.replace(/[\s.-]/g, '');

const matches =
  (pattern: RegExp, normalize: (value: string) => string): ValidatorFn =>
  (control) =>
    pattern.test(normalize(control.value)) ? null : { format: true };

/** Tra cứu phiếu giữ chỗ bằng mã phiếu và SĐT (API-32). */
@Component({
  selector: 'app-lookup',
  imports: [
    DatePipe,
    Hero,
    MatButton,
    MatFormFieldModule,
    MatIcon,
    MatInput,
    ReactiveFormsModule,
    StatusBadge,
  ],
  template: `
    <app-hero
      heading="Tra cứu phiếu"
      kicker="Phiếu giữ chỗ"
      icon="confirmation_number"
      image="hero-ticket.svg"
    >
      <p>Kiểm tra trạng thái và thời hạn giữ chỗ của bạn.</p>
    </app-hero>

    <div class="content">
      <section class="card panel" aria-labelledby="form-title">
        <h2 id="form-title">Thông tin tra cứu</h2>
        <p class="hint">Nhập mã phiếu và số điện thoại đã cung cấp cho nhân viên tư vấn.</p>
        <form class="form" [formGroup]="form" (ngSubmit)="submit()">
          <div class="field">
            <label for="code">Mã phiếu</label>
            <mat-form-field>
              <input
                matInput
                id="code"
                formControlName="code"
                [readonly]="loading()"
                autocomplete="off"
                autocapitalize="characters"
                spellcheck="false"
                placeholder="Ví dụ: GC-261218-J9K0"
              />
              <mat-error>Mã phiếu có dạng GC-261218-J9K0.</mat-error>
            </mat-form-field>
          </div>
          <div class="field">
            <label for="phone">Số điện thoại</label>
            <mat-form-field>
              <input
                matInput
                id="phone"
                type="tel"
                formControlName="phone"
                [readonly]="loading()"
                autocomplete="off"
                placeholder="Nhập số điện thoại"
              />
              <mat-error>Số điện thoại gồm 10 chữ số, bắt đầu bằng 0 hoặc +84.</mat-error>
            </mat-form-field>
          </div>
          <button matButton="filled" type="submit" [disabled]="loading()" disabledInteractive>
            <mat-icon>search</mat-icon>{{ loading() ? 'Đang tra cứu…' : 'Tra cứu' }}
          </button>
          <div role="alert">
            @if (error(); as err) {
              <p class="alert">
                <mat-icon class="icon-sm">{{ err.status === 429 ? 'lock' : 'info' }}</mat-icon>{{
                  err.message
                }}
              </p>
            }
          </div>
        </form>
      </section>

      <div role="status">
        @if (result(); as r) {
          <section class="card panel" aria-labelledby="result-title">
            <h2 id="result-title"><mat-icon>check_circle</mat-icon>Kết quả tra cứu</h2>
            <dl>
              <div>
                <dt>Mã phiếu</dt>
                <dd class="code">{{ r.code }}</dd>
              </div>
              <div>
                <dt>Trạng thái</dt>
                <dd><app-status-badge [status]="r.status" /></dd>
              </div>
              <div>
                <dt>Lớp</dt>
                <dd>{{ r.className }}</dd>
              </div>
              <div>
                <dt>Hạn giữ chỗ</dt>
                <dd>{{ r.expiresAt | date: 'dd/MM/yyyy HH:mm' : '+0700' }} (giờ Việt Nam)</dd>
              </div>
              <div>
                <dt>Số điện thoại</dt>
                <dd>{{ r.maskedPhone }}</dd>
              </div>
            </dl>
          </section>
        }
      </div>
    </div>
  `,
  styles: `
    .content {
      display: grid;
      gap: 16px;
      max-width: 720px;
      margin-top: 20px;
    }
    .hint {
      margin: 4px 0 16px;
      color: var(--app-muted);
    }
    h2 {
      display: flex;
      align-items: center;
      gap: 8px;
      mat-icon {
        color: var(--badge-success-fg);
      }
    }
    dl {
      display: grid;
      gap: 12px;
      margin-top: 16px;
      padding: 16px;
      border-radius: var(--app-radius);
      background: var(--app-panel);
    }
    dt {
      color: var(--app-muted);
    }
    dd {
      margin-top: 4px;
      font-weight: 500;
    }
    @media (min-width: 640px) {
      dl {
        grid-template-columns: 1fr 1fr;
      }
      button {
        justify-self: start;
      }
    }
  `,
})
export class Lookup {
  private readonly api = inject(ApiService);

  protected readonly loading = signal(false);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly result = signal<LookupResult | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    code: ['', matches(/^GC-\d{6}-[A-Z0-9]{4}$/, normalizeCode)],
    phone: ['', matches(/^(0|\+84)\d{9}$/, normalizePhone)],
  });

  constructor() {
    // Sửa ô nhập thì bỏ kết quả cũ, để không nhầm với thông tin mới
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.result.set(null);
      this.error.set(null);
    });
  }

  protected submit(): void {
    if (this.loading() || this.form.invalid) return;
    this.result.set(null);
    this.error.set(null);
    this.loading.set(true);
    const { code, phone } = this.form.getRawValue();
    const body = { code: normalizeCode(code), phone: normalizePhone(phone) };
    this.api.post<LookupResult>('/public/registrations/lookup', body).subscribe({
      next: (result) => {
        this.loading.set(false);
        this.result.set(result);
      },
      error: (err: ApiError) => {
        this.loading.set(false);
        this.error.set(err);
      },
    });
  }
}
