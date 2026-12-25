import { Component, inject } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Account } from '../core/models';
import { DialogForm } from '../shared/dialog-form';
import { DialogFrame } from '../shared/dialog-frame';
import { FormActions } from '../shared/form-actions';

/** Hỏi lại trước khi khóa hoặc mở khóa tài khoản (API-06). */
@Component({
  selector: 'app-account-status-dialog',
  imports: [DialogFrame, FormActions, ReactiveFormsModule],
  template: `
    <app-dialog-frame [heading]="action + ' tài khoản'" [busy]="saving()">
      <form class="form" [formGroup]="form" (ngSubmit)="submit()">
        <p>
          {{ action }} tài khoản của <strong>{{ account.fullName }}</strong> ({{ account.email }})?
          @if (account.isActive) {
            Người dùng này sẽ không đăng nhập được cho tới khi mở khóa.
          }
        </p>
        <app-form-actions [label]="action" [error]="error()" [saving]="saving()" />
      </form>
    </app-dialog-frame>
  `,
  styles: `
    p {
      overflow-wrap: anywhere;
    }
  `,
})
export class AccountStatusDialog extends DialogForm<Account> {
  protected readonly account = inject<Account>(MAT_DIALOG_DATA);
  protected readonly action = this.account.isActive ? 'Khóa' : 'Mở khóa';
  protected readonly doneText = `Đã ${this.action.toLowerCase()} tài khoản.`;
  protected readonly form = new FormGroup({});

  protected send() {
    return this.api.patch<Account>(`/accounts/${this.account.id}`, {
      isActive: !this.account.isActive,
    });
  }
}
