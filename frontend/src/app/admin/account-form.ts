import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { ApiError } from '../core/api-error';
import { Account, Role } from '../core/models';
import { DialogForm, changedOnly } from '../shared/dialog-form';
import { DialogFrame } from '../shared/dialog-frame';
import { FormActions } from '../shared/form-actions';
import { ROLE_LABELS } from '../shared/labels';
import { emailValidator, requiredText } from '../shared/validators';

export interface AccountFormData {
  /** Có thì là sửa họ tên và vai trò, không có thì là thêm tài khoản. */
  item?: Account;
}

/** Thêm tài khoản (API-05); sửa họ tên và vai trò (API-06). Email và mật khẩu không sửa ở đây. */
@Component({
  selector: 'app-account-form',
  imports: [DialogFrame, FormActions, MatFormFieldModule, MatInput, ReactiveFormsModule],
  template: `
    <app-dialog-frame [heading]="item ? 'Sửa tài khoản' : 'Thêm tài khoản'" [busy]="saving()">
      <form class="form" [formGroup]="form" (ngSubmit)="submit()">
        @let c = form.controls;
        <div class="field">
          <label for="full-name">Họ tên *</label>
          <mat-form-field>
            <input
              matInput
              id="full-name"
              formControlName="fullName"
              maxlength="100"
              autocomplete="off"
            />
            <mat-error>{{ c.fullName.getError('server') ?? 'Vui lòng nhập họ tên.' }}</mat-error>
          </mat-form-field>
        </div>
        <div class="field">
          <label for="email">Email *</label>
          <mat-form-field>
            <input
              matInput
              id="email"
              type="email"
              formControlName="email"
              maxlength="150"
              autocomplete="off"
              [readonly]="!!item"
            />
            @if (item) {
              <mat-hint>Không đổi email của tài khoản đã tạo.</mat-hint>
            }
            <mat-error>{{ c.email.getError('server') ?? 'Email không đúng định dạng.' }}</mat-error>
          </mat-form-field>
        </div>
        @if (!item) {
          <div class="field">
            <label for="password">Mật khẩu (ít nhất 8 ký tự) *</label>
            <mat-form-field>
              <input
                matInput
                id="password"
                type="password"
                formControlName="password"
                autocomplete="new-password"
              />
              <mat-error>{{
                c.password.getError('server') ?? 'Mật khẩu phải có ít nhất 8 ký tự.'
              }}</mat-error>
            </mat-form-field>
          </div>
        }
        <div class="field">
          <label for="role">Vai trò *</label>
          <mat-form-field>
            <select matNativeControl id="role" formControlName="role">
              @for (role of roles; track role.value) {
                <option [value]="role.value">{{ role.label }}</option>
              }
            </select>
            <mat-error>{{ c.role.getError('server') }}</mat-error>
          </mat-form-field>
        </div>
        <app-form-actions [error]="error()" [saving]="saving()" />
      </form>
    </app-dialog-frame>
  `,
})
export class AccountForm extends DialogForm<Account> {
  protected readonly item = inject<AccountFormData>(MAT_DIALOG_DATA).item;
  protected readonly doneText = this.item ? 'Đã lưu tài khoản.' : 'Đã thêm tài khoản.';
  protected readonly roles = Object.entries(ROLE_LABELS).map(([value, label]) => ({
    value,
    label,
  }));

  protected readonly form = inject(NonNullableFormBuilder).group({
    fullName: [this.item?.fullName ?? '', requiredText(100)],
    email: [this.item?.email ?? '', emailValidator],
    password: ['', this.item ? [] : [Validators.required, Validators.minLength(8)]],
    role: [this.item?.role ?? ('STAFF' as Role)],
  });

  protected override describe(err: ApiError): ApiError {
    return err.code === 'DUPLICATE_VALUE' ? err.with('Email đã có tài khoản khác sử dụng.') : err;
  }

  protected send() {
    const { fullName, email, password, role } = this.form.getRawValue();
    const body = { fullName: fullName.trim(), role };
    return this.item
      ? this.api.patch<Account>(`/accounts/${this.item.id}`, changedOnly(this.form, body))
      : this.api.post<Account>('/accounts', {
          ...body,
          email: email.trim().toLowerCase(),
          password,
        });
  }
}
