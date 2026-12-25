import { Component, inject, input } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatDialogRef } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';

/** Cuối form trong hộp thoại: lỗi chung, nút Hủy và nút gửi. */
@Component({
  selector: 'app-form-actions',
  imports: [MatButton, MatIcon],
  template: `
    @if (error()) {
      <p class="alert" role="alert"><mat-icon class="icon-sm">error</mat-icon>{{ error() }}</p>
    }
    <div>
      <button matButton="outlined" type="button" [disabled]="saving()" (click)="ref.close()">
        Hủy
      </button>
      <button matButton="filled" type="submit" [disabled]="saving()" disabledInteractive>
        {{ saving() ? 'Đang lưu…' : label() }}
      </button>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      gap: 16px;
    }
    div {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
    }
  `,
})
export class FormActions {
  readonly error = input('');
  readonly saving = input(false);
  readonly label = input('Lưu');
  protected readonly ref = inject(MatDialogRef);
}
