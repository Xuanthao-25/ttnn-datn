import { Component, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { EligibilityResult } from '../core/models';

/** Kiểm tra điều kiện đăng ký (API-31, gọi như khách) và gợi ý lớp thay thế. */
@Component({
  selector: 'app-registration-check',
  imports: [MatButton, MatIcon, RouterLink],
  host: { class: 'card panel' },
  template: `
    <h2><mat-icon>check_circle</mat-icon>Điều kiện đăng ký</h2>
    <p class="hint">Kiểm tra tình trạng nhận đăng ký của lớp trước khi liên hệ trung tâm.</p>
    <button
      matButton="filled"
      type="button"
      [disabled]="check.isLoading()"
      disabledInteractive
      (click)="run()"
    >
      <mat-icon>search</mat-icon
      >{{ check.isLoading() ? 'Đang kiểm tra…' : 'Kiểm tra điều kiện đăng ký' }}
    </button>

    <div role="status">
      @if (check.error(); as error) {
        <p class="alert"><mat-icon class="icon-sm">error</mat-icon>{{ error.message }}</p>
      } @else if (check.hasValue()) {
        @let result = check.value();
        @if (result.eligible) {
          <div class="result ok">
            <h3><mat-icon class="icon-sm">check_circle</mat-icon>Đủ điều kiện</h3>
            <p>
              Lớp còn {{ result.availableSeats }} chỗ. Phiếu giữ chỗ có hiệu lực
              {{ result.holdHours }} giờ.
            </p>
            <p>Vui lòng liên hệ nhân viên tư vấn của trung tâm để được hỗ trợ giữ chỗ.</p>
          </div>
        } @else if (result.reasonCode === 'CLASS_FULL') {
          <div class="result full">
            <h3><mat-icon class="icon-sm">info</mat-icon>Lớp đã đủ chỗ</h3>
            <p>
              {{
                result.alternatives?.length
                  ? 'Bạn có thể tham khảo lớp khác cùng khóa bên dưới.'
                  : 'Hiện chưa có lớp khác cùng khóa còn chỗ.'
              }}
            </p>
          </div>
          @if (result.alternatives?.length) {
            <h3 class="alt-title">Lớp khác cùng khóa</h3>
            <ul>
              @for (item of result.alternatives; track item.id) {
                <li>
                  <div>
                    <p class="alt-code">{{ item.code }}</p>
                    <p class="alt-seats">Còn {{ item.availableSeats }} chỗ</p>
                  </div>
                  <a
                    matButton="outlined"
                    [routerLink]="['/lop-dang-mo', item.id]"
                    [attr.aria-label]="'Xem lớp ' + item.code"
                    >Xem lớp<mat-icon iconPositionEnd>arrow_forward</mat-icon></a
                  >
                </li>
              }
            </ul>
          }
        } @else {
          <div class="result">
            <h3><mat-icon class="icon-sm">info</mat-icon>Lớp hiện không nhận đăng ký</h3>
          </div>
        }
      }
    </div>
  `,
  styles: `
    h2 {
      display: flex;
      align-items: center;
      gap: 8px;
      mat-icon {
        color: var(--app-primary);
      }
    }
    .hint {
      margin: 8px 0 16px;
      color: var(--app-muted);
    }
    button {
      width: 100%;
    }
    .alert,
    .result {
      margin-top: 12px;
    }
    .result {
      padding: 14px;
      border: 1px solid var(--app-line);
      border-radius: var(--app-radius);
      background: var(--app-panel);
      h3 {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 16px;
        font-weight: 700;
      }
      p {
        margin-top: 6px;
      }
    }
    .ok {
      border-color: #b7ddc9;
      background: #eaf6ef;
      color: var(--badge-success-fg);
    }
    .full {
      border-color: var(--app-error-line);
      background: var(--app-error-bg);
      color: var(--app-error);
    }
    .alt-title {
      margin: 16px 0 10px;
      font-size: 16px;
      font-weight: 700;
    }
    ul {
      border: 1px solid var(--app-line);
      border-radius: var(--app-radius);
      list-style: none;
    }
    li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 12px;
    }
    li + li {
      border-top: 1px solid var(--app-line);
    }
    .alt-code {
      color: var(--app-primary);
      font-weight: 700;
    }
    .alt-seats {
      color: var(--badge-success-fg);
    }
  `,
})
export class RegistrationCheck {
  private readonly api = inject(ApiService);
  readonly classId = input.required<number>();

  /** Số lần bấm nút; chuyển sang lớp khác thì về 0, nên kết quả của lớp cũ tự biến mất. */
  private readonly attempt = linkedSignal({ source: this.classId, computation: () => 0 });

  protected readonly check = rxResource({
    params: () =>
      this.attempt() ? { classId: this.classId(), attempt: this.attempt() } : undefined,
    stream: ({ params }) =>
      this.api.post<EligibilityResult>(
        '/registrations/check-eligibility',
        { classId: params.classId },
        { isPublic: true },
      ),
  });

  protected run(): void {
    if (!this.check.isLoading()) this.attempt.update((n) => n + 1);
  }
}
