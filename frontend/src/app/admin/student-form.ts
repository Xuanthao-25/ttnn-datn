import { Component, ResourceRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ApiError } from '../core/api-error';
import { ApiService } from '../core/api.service';
import { Catalog } from '../core/catalog';
import { Student } from '../core/models';
import { DialogFrame } from '../shared/dialog-frame';
import { clearServerErrors, showServerErrors } from '../shared/server-errors';
import { TOAST } from '../shared/toast';
import {
  fullNameValidator,
  localPhone,
  optionalEmailValidator,
  phoneValidator,
} from '../shared/validators';

export interface StudentFormData {
  /** Có thì là sửa hồ sơ, không có thì là thêm học viên. */
  item?: Student;
  catalog: ResourceRef<Catalog | undefined>;
}

/** Thêm học viên (API-25) và sửa hồ sơ (API-26). */
@Component({
  selector: 'app-student-form',
  imports: [DialogFrame, MatButton, MatFormFieldModule, MatIcon, MatInput, ReactiveFormsModule],
  template: `
    <app-dialog-frame [heading]="item ? 'Sửa hồ sơ học viên' : 'Thêm học viên'" [busy]="saving()">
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
            <mat-error>{{
              c.fullName.getError('server') ?? 'Họ tên phải có từ 2 đến 100 ký tự.'
            }}</mat-error>
          </mat-form-field>
        </div>
        <div class="field">
          <label for="phone">Số điện thoại *</label>
          <mat-form-field>
            <input matInput id="phone" type="tel" formControlName="phone" autocomplete="off" />
            <mat-error>{{
              c.phone.getError('server') ?? 'Số điện thoại gồm 10 chữ số, bắt đầu bằng 0 hoặc +84.'
            }}</mat-error>
          </mat-form-field>
        </div>
        <div class="field">
          <label for="email">Email</label>
          <mat-form-field>
            <input
              matInput
              id="email"
              type="email"
              formControlName="email"
              maxlength="150"
              autocomplete="off"
            />
            <mat-error>{{ c.email.getError('server') ?? 'Email không đúng định dạng.' }}</mat-error>
          </mat-form-field>
        </div>
        <div class="field">
          <label for="level">Trình độ</label>
          <mat-form-field>
            <select matNativeControl id="level" formControlName="declaredLevelId">
              <option value="">Chưa khai báo</option>
              @for (group of levelGroups(); track group.id) {
                <optgroup [label]="group.name">
                  @for (level of group.levels; track level.id) {
                    <option [value]="level.id">{{ level.name }}</option>
                  }
                </optgroup>
              }
            </select>
            <mat-error>{{ c.declaredLevelId.getError('server') }}</mat-error>
          </mat-form-field>
          @if (data.catalog.error()) {
            <p class="hint">
              Không tải được danh sách trình độ.
              <button matButton type="button" (click)="data.catalog.reload()">Thử lại</button>
            </p>
          }
        </div>
        <div class="field">
          <label for="goal">Mục tiêu học</label>
          <mat-form-field>
            <textarea matInput id="goal" rows="2" formControlName="goal" maxlength="255"></textarea>
          </mat-form-field>
        </div>
        <div class="field">
          <label for="availability">Lịch rảnh</label>
          <mat-form-field>
            <input
              matInput
              id="availability"
              formControlName="availabilityNote"
              maxlength="255"
              autocomplete="off"
              placeholder="Ví dụ: Tối thứ 2, 4, 6"
            />
          </mat-form-field>
        </div>
        @if (error()) {
          <p class="alert" role="alert"><mat-icon class="icon-sm">error</mat-icon>{{ error() }}</p>
        }
        <div class="actions">
          <button matButton="outlined" type="button" [disabled]="saving()" (click)="ref.close()">
            Hủy
          </button>
          <button matButton="filled" type="submit" [disabled]="saving()" disabledInteractive>
            {{ saving() ? 'Đang lưu…' : 'Lưu' }}
          </button>
        </div>
      </form>
    </app-dialog-frame>
  `,
  styles: `
    .hint {
      color: var(--app-muted);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
    }
  `,
})
export class StudentForm {
  private readonly api = inject(ApiService);
  private readonly snackBar = inject(MatSnackBar);
  protected readonly ref = inject<MatDialogRef<StudentForm, boolean>>(MatDialogRef);
  protected readonly data = inject<StudentFormData>(MAT_DIALOG_DATA);
  protected readonly item = this.data.item;

  protected readonly saving = signal(false);
  protected readonly error = signal('');

  protected readonly form = inject(NonNullableFormBuilder).group({
    fullName: [this.item?.fullName ?? '', fullNameValidator],
    phone: [this.item?.phone ?? '', phoneValidator],
    email: [this.item?.email ?? '', optionalEmailValidator],
    declaredLevelId: [String(this.item?.declaredLevelId ?? '')],
    goal: [this.item?.goal ?? ''],
    availabilityNote: [this.item?.availabilityNote ?? ''],
  });

  protected readonly levelGroups = computed(() => {
    if (!this.data.catalog.hasValue()) return [];
    const { languages, levels } = this.data.catalog.value()!;
    return languages
      .map((l) => ({ ...l, levels: levels.filter((level) => level.languageId === l.id) }))
      .filter((group) => group.levels.length);
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      clearServerErrors(this.form);
      this.error.set('');
      this.ref.disableClose = true; // đang nhập dở thì không đóng khi lỡ bấm ra ngoài
    });
  }

  protected submit(): void {
    if (this.saving()) return;
    clearServerErrors(this.form);
    if (this.form.invalid) return;
    this.error.set('');
    this.saving.set(true);
    this.ref.disableClose = true;

    const value = this.form.getRawValue();
    const body = {
      fullName: value.fullName.trim(),
      phone: localPhone(value.phone),
      email: value.email.trim() || null,
      declaredLevelId: value.declaredLevelId ? Number(value.declaredLevelId) : null,
      goal: value.goal.trim() || null,
      availabilityNote: value.availabilityNote.trim() || null,
    };
    const request = this.item
      ? this.api.patch<Student>(`/students/${this.item.id}`, body)
      : this.api.post<Student>('/students', body);
    request.subscribe({
      next: () => {
        this.snackBar.open(this.item ? 'Đã lưu hồ sơ.' : 'Đã thêm học viên.', undefined, TOAST);
        this.ref.close(true);
      },
      error: (err: ApiError) => {
        this.saving.set(false);
        this.error.set(
          showServerErrors(this.form, err, {
            DUPLICATE_VALUE: 'Số điện thoại này đã có hồ sơ học viên khác.',
          }),
        );
      },
    });
  }
}
