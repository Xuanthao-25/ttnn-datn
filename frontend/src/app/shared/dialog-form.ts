import { DestroyRef, Directive, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable } from 'rxjs';
import { ApiError } from '../core/api-error';
import { ApiService } from '../core/api.service';
import { clearServerErrors, showServerErrors } from './server-errors';
import { TOAST } from './toast';

/**
 * Phần chung của các form trong hộp thoại: chỉ gửi một lần, gắn lỗi Backend vào đúng ô,
 * lưu xong thì báo và đóng, trả về dữ liệu Backend vừa lưu.
 */
@Directive()
export abstract class DialogForm<T> implements OnInit {
  protected readonly api = inject(ApiService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);
  private readonly ref = inject<MatDialogRef<unknown, T>>(MatDialogRef);

  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly error = signal('');

  protected abstract readonly form: FormGroup;
  protected abstract readonly doneText: string;
  protected abstract send(): Observable<T>;

  /** Đổi thông báo hoặc tên trường của lỗi Backend cho hợp với form. */
  protected describe(error: ApiError): ApiError {
    return error;
  }

  ngOnInit(): void {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      clearServerErrors(this.form);
      this.error.set('');
      this.ref.disableClose = true; // đang nhập dở thì không đóng khi lỡ bấm ra ngoài
    });
  }

  protected submit(): void {
    if (this.saving()) return;
    this.submitted.set(true);
    clearServerErrors(this.form);
    if (this.form.invalid) return;
    this.error.set('');
    this.saving.set(true);
    this.ref.disableClose = true;
    this.send().subscribe({
      next: (saved) => {
        this.snackBar.open(this.doneText, undefined, TOAST);
        this.ref.close(saved);
      },
      error: (err: ApiError) => {
        this.saving.set(false);
        this.error.set(showServerErrors(this.form, this.describe(err)));
      },
    });
  }
}

/**
 * Chỉ giữ các trường người dùng đã sửa, để PATCH không ghi đè thay đổi người khác vừa lưu.
 * Tên trường trong body phải trùng tên ô trong form.
 */
export function changedOnly<B extends object>(form: FormGroup, body: B): Partial<B> {
  return Object.fromEntries(
    Object.entries(body).filter(([key]) => form.get(key)?.dirty),
  ) as Partial<B>;
}
