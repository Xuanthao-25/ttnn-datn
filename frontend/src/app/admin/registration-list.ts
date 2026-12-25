import { Component, computed, effect, inject, input, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { ClassItem, Page, Registration } from '../core/models';
import { EmptyState } from '../shared/empty-state';
import { FilterSelect } from '../shared/filter-select';
import { SOURCE_LABELS, VnTimePipe } from '../shared/labels';
import { Loading } from '../shared/loading';
import { PageHeader } from '../shared/page-header';
import { Pagination } from '../shared/pagination';
import { StatusBadge, statusLabel } from '../shared/status-badge';
import { DialogMode, RegistrationDialog, RegistrationDialogData } from './registration-dialog';
import { StatusCounts } from './status-counts';

/** Phiếu giữ chỗ (API-33). Bộ lọc nằm trên địa chỉ trang. */
@Component({
  selector: 'app-registration-list',
  imports: [
    EmptyState,
    FilterSelect,
    Loading,
    MatButton,
    MatIcon,
    MatIconButton,
    PageHeader,
    Pagination,
    RouterLink,
    StatusBadge,
    StatusCounts,
    VnTimePipe,
  ],
  template: `
    <app-page-header
      heading="Phiếu giữ chỗ"
      description="Theo dõi và xử lý các phiếu đăng ký giữ chỗ của học viên."
    >
      <a matButton="filled" routerLink="tao-moi"><mat-icon>add</mat-icon>Tạo phiếu</a>
    </app-page-header>

    <app-status-counts [selected]="status()" (selectedChange)="filter({ status: $event })" />

    <section class="card filters" aria-labelledby="filter-title">
      <h2 id="filter-title"><mat-icon>tune</mat-icon>Bộ lọc</h2>
      <div class="controls">
        <app-filter-select
          label="Trạng thái"
          allLabel="Tất cả trạng thái"
          [options]="statusOptions"
          [value]="status()"
          (valueChange)="filter({ status: $event })"
        />
        <app-filter-select
          label="Lớp"
          allLabel="Tất cả lớp"
          [options]="classOptions()"
          [value]="classId()"
          (valueChange)="filter({ classId: $event })"
        />
        <app-filter-select
          label="Nguồn"
          allLabel="Tất cả nguồn"
          [options]="sourceOptions"
          [value]="source()"
          (valueChange)="filter({ source: $event })"
        />
        <button matButton="outlined" type="button" (click)="reset()">
          <mat-icon>restart_alt</mat-icon>Đặt lại
        </button>
      </div>
    </section>

    <section class="card list" aria-labelledby="list-title">
      <h2 id="list-title">
        Danh sách phiếu giữ chỗ
        @if (registrations.hasValue()) {
          <span class="count" role="status">{{ registrations.value().meta.total }} phiếu</span>
        }
      </h2>
      @if (registrations.hasValue()) {
        @let result = registrations.value();
        @if (result.items.length) {
          <table class="data-table">
            <thead>
              <tr>
                <th scope="col">Mã phiếu</th>
                <th scope="col">Họ tên</th>
                <th scope="col">Lớp</th>
                <th scope="col">Nguồn</th>
                <th scope="col">Trạng thái</th>
                <th scope="col">Hạn giữ chỗ</th>
                <th scope="col">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              @for (r of result.items; track r.id) {
                <tr>
                  <td data-label="Mã phiếu">
                    <button type="button" class="link" (click)="open(r)">{{ r.code }}</button>
                  </td>
                  <td data-label="Họ tên">
                    <strong>{{ r.contactFullName }}</strong>
                  </td>
                  <td data-label="Lớp">
                    <span class="muted">{{ r.classCode }}</span>
                  </td>
                  <td data-label="Nguồn">
                    <span class="muted">{{ sourceLabels[r.source] }}</span>
                  </td>
                  <td data-label="Trạng thái"><app-status-badge [status]="r.status" /></td>
                  <td data-label="Hạn giữ chỗ">
                    <time class="muted" [attr.datetime]="r.expiresAt">{{
                      r.expiresAt | vnTime
                    }}</time>
                  </td>
                  <td data-label="Thao tác">
                    <span class="actions">
                      <button
                        matIconButton
                        type="button"
                        class="view"
                        title="Xem chi tiết"
                        [attr.aria-label]="'Xem chi tiết phiếu ' + r.code"
                        (click)="open(r)"
                      >
                        <mat-icon>visibility</mat-icon>
                      </button>
                      @if (r.status === 'HOLD') {
                        <button
                          matIconButton
                          type="button"
                          class="confirm"
                          title="Xác nhận"
                          [attr.aria-label]="'Xác nhận phiếu ' + r.code"
                          (click)="open(r, 'confirm')"
                        >
                          <mat-icon>check</mat-icon>
                        </button>
                        <button
                          matIconButton
                          type="button"
                          class="cancel"
                          title="Hủy phiếu"
                          [attr.aria-label]="'Hủy phiếu ' + r.code"
                          (click)="open(r, 'cancel')"
                        >
                          <mat-icon>close</mat-icon>
                        </button>
                      }
                    </span>
                  </td>
                </tr>
              }
            </tbody>
          </table>
          <app-pagination [meta]="result.meta" unit="phiếu" (pageChange)="goToPage($event)" />
        } @else {
          <app-empty-state heading="Không tìm thấy phiếu phù hợp" />
        }
      } @else if (registrations.error(); as error) {
        <app-empty-state
          icon="error"
          heading="Không tải được danh sách phiếu"
          [message]="error.message"
        >
          <button matButton="outlined" type="button" (click)="registrations.reload()">
            Thử lại
          </button>
        </app-empty-state>
      } @else {
        <app-loading />
      }
    </section>
  `,
  styles: `
    .actions {
      display: flex;
      margin-left: -10px;
    }
    .view {
      color: var(--app-primary);
    }
    .confirm {
      color: var(--badge-success-fg);
    }
    .cancel {
      color: var(--app-error);
    }
    td strong {
      font-weight: 500;
    }
  `,
})
export class RegistrationList {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly counts = viewChild.required(StatusCounts);

  // Lấy từ query của địa chỉ
  readonly status = input<string>();
  readonly classId = input<string>();
  readonly source = input<string>();
  readonly page = input<string>();

  protected readonly registrations = rxResource({
    params: () => ({
      status: this.status(),
      classId: this.classId(),
      source: this.source(),
      page: this.page(),
      limit: 20,
    }),
    stream: ({ params }) => this.api.get<Page<Registration>>('/registrations', { params }),
  });
  private readonly classes = rxResource({
    stream: () => this.api.getAll<ClassItem>('/classes'),
  });

  protected readonly sourceLabels = SOURCE_LABELS;
  protected readonly statusOptions = (['HOLD', 'CONFIRMED', 'CANCELLED', 'EXPIRED'] as const).map(
    (value) => ({ value, label: statusLabel(value) }),
  );
  protected readonly classOptions = computed(() =>
    this.classes.hasValue()
      ? this.classes.value().map((c) => ({ value: c.id, label: c.code }))
      : [],
  );
  protected readonly sourceOptions = Object.entries(SOURCE_LABELS).map(([value, label]) => ({
    value,
    label,
  }));

  constructor() {
    // Xử lý xong phiếu cuối cùng của trang cuối thì trang đó hết phiếu: lùi về trang còn phiếu
    effect(() => {
      if (!this.registrations.hasValue()) return;
      const { items, meta } = this.registrations.value();
      if (!items.length && meta.total) this.goToPage(Math.ceil(meta.total / meta.limit));
    });
  }

  protected open(registration: Registration, mode: DialogMode = 'details'): void {
    const ref = this.dialog.open<RegistrationDialog, RegistrationDialogData>(RegistrationDialog, {
      data: { id: registration.id, mode },
      width: '640px',
      maxWidth: 'calc(100vw - 24px)',
      maxHeight: '90dvh',
    });
    ref.componentInstance.changed.subscribe(() => {
      this.registrations.reload();
      this.counts().reload();
    });
  }

  /** Đổi bộ lọc thì về trang 1. */
  protected filter(change: Record<string, string | null>): void {
    this.navigate({ ...change, page: null });
  }

  protected goToPage(page: number): void {
    this.navigate({ page });
  }

  protected reset(): void {
    this.navigate({ status: null, classId: null, source: null, page: null });
  }

  private navigate(queryParams: Record<string, string | number | null>): void {
    void this.router.navigate(['/quan-tri/phieu-giu-cho'], {
      queryParams,
      queryParamsHandling: 'merge',
    });
  }
}
