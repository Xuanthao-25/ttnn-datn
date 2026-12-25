import { Component, inject, input } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatDialogConfig, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';

/** Kích thước chung của hộp thoại quản trị. */
export const DIALOG_SIZE: MatDialogConfig = {
  width: '640px',
  maxWidth: 'calc(100vw - 24px)',
  maxHeight: '90dvh',
};

/** Khung hộp thoại: tiêu đề, nút đóng (khóa khi đang lưu) và nội dung cuộn được. */
@Component({
  selector: 'app-dialog-frame',
  imports: [MatDialogModule, MatIcon, MatIconButton],
  template: `
    <header>
      <h2 mat-dialog-title>{{ heading() }}</h2>
      <button
        matIconButton
        type="button"
        aria-label="Đóng hộp thoại"
        [disabled]="busy()"
        (click)="ref.close()"
      >
        <mat-icon>close</mat-icon>
      </button>
    </header>
    <mat-dialog-content><ng-content /></mat-dialog-content>
  `,
  styles: `
    :host {
      display: contents;
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 8px 8px 20px;
      border-bottom: 1px solid var(--app-line);
    }
    h2 {
      padding: 0;
      font-weight: 700;
      overflow-wrap: anywhere;
    }
    h2::before {
      display: none;
    }
    mat-dialog-content.mat-mdc-dialog-content {
      padding: 20px;
      /* Material giới hạn 65vh; trừ phần tiêu đề để cả hộp thoại cao tối đa 90% */
      max-height: calc(90dvh - 57px);
      letter-spacing: 0;
    }
  `,
})
export class DialogFrame {
  readonly heading = input.required<string>();
  readonly busy = input(false);
  protected readonly ref = inject(MatDialogRef);
}
