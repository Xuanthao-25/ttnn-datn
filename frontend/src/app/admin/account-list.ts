import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { Router } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Account, Page } from '../core/models';
import { DIALOG_SIZE } from '../shared/dialog-frame';
import { EmptyState } from '../shared/empty-state';
import { ROLE_LABELS } from '../shared/labels';
import { Loading } from '../shared/loading';
import { PageHeader } from '../shared/page-header';
import { Pagination } from '../shared/pagination';
import { StatusBadge } from '../shared/status-badge';
import { AccountForm, AccountFormData } from './account-form';
import { AccountStatusDialog } from './account-status-dialog';

/** Tài khoản (API-04), chỉ QTV. */
@Component({
  selector: 'app-account-list',
  imports: [
    DatePipe,
    EmptyState,
    Loading,
    MatButton,
    MatIcon,
    MatIconButton,
    PageHeader,
    Pagination,
    StatusBadge,
  ],
  template: `
    <app-page-header
      heading="Tài khoản"
      description="Quản lý tài khoản và vai trò trong trang quản trị."
    >
      <button matButton="filled" type="button" (click)="edit()">
        <mat-icon>add</mat-icon>Thêm tài khoản
      </button>
    </app-page-header>

    <section class="card list" aria-labelledby="list-title">
      <h2 id="list-title">
        Danh sách tài khoản
        @if (accounts.hasValue()) {
          <span class="count" role="status">{{ accounts.value().meta.total }} tài khoản</span>
        }
      </h2>
      @if (accounts.hasValue()) {
        @let result = accounts.value();
        <table class="data-table">
          <thead>
            <tr>
              <th scope="col">Họ tên</th>
              <th scope="col">Email</th>
              <th scope="col">Vai trò</th>
              <th scope="col">Trạng thái</th>
              <th scope="col">Ngày tạo</th>
              <th scope="col">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            @for (a of result.items; track a.id) {
              <tr>
                <td data-label="Họ tên">
                  <span>{{ a.fullName }}</span>
                </td>
                <td data-label="Email">
                  <span class="muted">{{ a.email }}</span>
                </td>
                <td data-label="Vai trò">
                  <span>{{ roleLabels[a.role] }}</span>
                </td>
                <td data-label="Trạng thái">
                  <app-status-badge [status]="a.isActive ? 'ACCOUNT_ACTIVE' : 'ACCOUNT_LOCKED'" />
                </td>
                <td data-label="Ngày tạo">
                  <span class="muted">{{ a.createdAt | date: 'dd/MM/yyyy' : '+0700' }}</span>
                </td>
                <td data-label="Thao tác">
                  <span class="actions">
                    <button
                      matIconButton
                      type="button"
                      class="edit"
                      title="Sửa"
                      [attr.aria-label]="'Sửa ' + a.email"
                      (click)="edit(a)"
                    >
                      <mat-icon>edit</mat-icon>
                    </button>
                    <button
                      matButton
                      type="button"
                      [attr.aria-label]="(a.isActive ? 'Khóa ' : 'Mở khóa ') + a.email"
                      (click)="toggle(a)"
                    >
                      {{ a.isActive ? 'Khóa' : 'Mở khóa' }}
                    </button>
                  </span>
                </td>
              </tr>
            }
          </tbody>
        </table>
        <app-pagination [meta]="result.meta" unit="tài khoản" (pageChange)="page.set($event)" />
      } @else if (accounts.error(); as err) {
        <app-empty-state
          icon="error"
          heading="Không tải được danh sách tài khoản"
          [message]="err.message"
        >
          <button matButton="outlined" type="button" (click)="accounts.reload()">Thử lại</button>
        </app-empty-state>
      } @else {
        <app-loading />
      }
    </section>
  `,
  styles: `
    .actions {
      display: flex;
      align-items: center;
      margin-left: -10px;
      white-space: nowrap;
    }
    .edit {
      color: var(--app-primary);
    }
  `,
})
export class AccountList {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);

  protected readonly page = signal(1);
  protected readonly accounts = rxResource({
    params: () => ({ page: this.page(), limit: 20 }),
    stream: ({ params }) => this.api.get<Page<Account>>('/accounts', { params }),
  });
  protected readonly roleLabels = ROLE_LABELS;

  /** Không truyền tài khoản thì là thêm mới. */
  protected edit(item?: Account): void {
    this.dialog
      .open<AccountForm, AccountFormData, Account>(AccountForm, { ...DIALOG_SIZE, data: { item } })
      .afterClosed()
      .subscribe((saved) => this.refresh(saved));
  }

  protected toggle(account: Account): void {
    this.dialog
      .open<AccountStatusDialog, Account, Account>(AccountStatusDialog, {
        ...DIALOG_SIZE,
        data: account,
      })
      .afterClosed()
      .subscribe((saved) => this.refresh(saved));
  }

  private refresh(saved?: Account): void {
    if (!saved) return;
    if (saved.id === this.auth.account()?.id) {
      // Sửa chính mình: cập nhật tên trên đầu trang; tự hạ quyền thì không còn được ở trang này
      this.auth.updateAccount(saved);
      if (saved.role !== 'ADMIN') {
        void this.router.navigateByUrl('/quan-tri/phieu-giu-cho');
        return;
      }
    }
    this.accounts.reload();
  }
}
