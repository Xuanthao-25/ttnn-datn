import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCheckbox } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { Language, Teacher } from '../core/models';
import { DialogForm, changedOnly } from '../shared/dialog-form';
import { DialogFrame } from '../shared/dialog-frame';
import { FormActions } from '../shared/form-actions';
import {
  localPhone,
  optionalEmailValidator,
  optionalPhoneValidator,
  requiredText,
} from '../shared/validators';

export interface TeacherFormData {
  /** Có thì là sửa giáo viên, không có thì là thêm giáo viên. */
  item?: Teacher;
  languages: Language[];
}

/** Thêm giáo viên (API-15), sửa và ngừng giáo viên (API-16), chỉ QTV. */
@Component({
  selector: 'app-teacher-form',
  imports: [
    DialogFrame,
    FormActions,
    MatCheckbox,
    MatFormFieldModule,
    MatInput,
    ReactiveFormsModule,
  ],
  template: `
    <app-dialog-frame [heading]="item ? 'Sửa giáo viên' : 'Thêm giáo viên'" [busy]="saving()">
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
        <div class="grid">
          <div class="field">
            <label for="phone">Số điện thoại</label>
            <mat-form-field>
              <input matInput id="phone" type="tel" formControlName="phone" autocomplete="off" />
              <mat-error>{{
                c.phone.getError('server') ??
                  'Số điện thoại gồm 10 chữ số, bắt đầu bằng 0 hoặc +84.'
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
              <mat-error>{{
                c.email.getError('server') ?? 'Email không đúng định dạng.'
              }}</mat-error>
            </mat-form-field>
          </div>
        </div>
        <div class="field">
          <label for="bio">Giới thiệu</label>
          <mat-form-field>
            <textarea matInput id="bio" rows="3" formControlName="bio" maxlength="5000"></textarea>
          </mat-form-field>
        </div>
        <fieldset>
          <legend>Ngôn ngữ dạy *</legend>
          @for (language of data.languages; track language.id) {
            <mat-checkbox
              [checked]="c.languageIds.value.includes(language.id)"
              (change)="toggleLanguage(language.id, $event.checked)"
              >{{ language.name }}</mat-checkbox
            >
          }
          @if (c.languageIds.getError('server'); as message) {
            <p class="error" role="alert">{{ message }}</p>
          } @else if (submitted() && c.languageIds.invalid) {
            <p class="error" role="alert">Vui lòng chọn ít nhất một ngôn ngữ.</p>
          }
        </fieldset>
        <div>
          <mat-checkbox formControlName="isActive">Đang hoạt động</mat-checkbox>
          @if (c.isActive.getError('server'); as message) {
            <p class="error" role="alert">{{ message }}</p>
          }
        </div>
        <app-form-actions [error]="error()" [saving]="saving()" />
      </form>
    </app-dialog-frame>
  `,
  styles: `
    .grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 16px;
      align-items: start;
    }
    fieldset {
      display: flex;
      flex-wrap: wrap;
      gap: 0 16px;
      min-width: 0;
      margin: 0;
      padding: 0;
      border: 0;
    }
    legend {
      padding: 0;
      font-weight: 500;
    }
    .error {
      flex-basis: 100%;
      color: var(--app-error);
    }
    @media (min-width: 640px) {
      .grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `,
})
export class TeacherForm extends DialogForm<Teacher> {
  protected readonly data = inject<TeacherFormData>(MAT_DIALOG_DATA);
  protected readonly item = this.data.item;
  protected readonly doneText = this.item ? 'Đã lưu giáo viên.' : 'Đã thêm giáo viên.';

  protected readonly form = inject(NonNullableFormBuilder).group({
    fullName: [this.item?.fullName ?? '', requiredText(100)],
    phone: [this.item?.phone ?? '', optionalPhoneValidator],
    email: [this.item?.email ?? '', optionalEmailValidator],
    bio: [this.item?.bio ?? ''],
    languageIds: [this.item?.languageIds ?? ([] as number[]), Validators.required],
    isActive: [this.item?.isActive ?? true],
  });

  protected toggleLanguage(id: number, checked: boolean): void {
    const control = this.form.controls.languageIds;
    const others = control.value.filter((x) => x !== id);
    control.markAsDirty();
    control.setValue(checked ? [...others, id] : others);
  }

  protected send() {
    const value = this.form.getRawValue();
    const body = {
      fullName: value.fullName.trim(),
      phone: localPhone(value.phone) || null,
      email: value.email.trim() || null,
      bio: value.bio.trim() || null,
      languageIds: value.languageIds,
      isActive: value.isActive,
    };
    return this.item
      ? this.api.patch<Teacher>(`/teachers/${this.item.id}`, changedOnly(this.form, body))
      : this.api.post<Teacher>('/teachers', body);
  }
}
