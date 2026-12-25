import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { ApiError } from '../core/api-error';
import { Catalog, groupByLanguage } from '../core/catalog';
import { Course } from '../core/models';
import { DialogForm, changedOnly } from '../shared/dialog-form';
import { DialogFrame } from '../shared/dialog-frame';
import { FormActions } from '../shared/form-actions';
import { requiredText } from '../shared/validators';

export interface CourseFormData {
  /** Có thì là sửa khóa, không có thì là thêm khóa. */
  item?: Course;
  catalog: Catalog;
}

/** Thêm khóa học (API-12) và sửa khóa học (API-13), chỉ QTV. */
@Component({
  selector: 'app-course-form',
  imports: [DialogFrame, FormActions, MatFormFieldModule, MatInput, ReactiveFormsModule],
  template: `
    <app-dialog-frame [heading]="item ? 'Sửa khóa học' : 'Thêm khóa học'" [busy]="saving()">
      <form class="form" [formGroup]="form" (ngSubmit)="submit()">
        @let c = form.controls;
        <div class="grid">
          <div class="field">
            <label for="program">Chương trình *</label>
            <mat-form-field>
              <select matNativeControl id="program" formControlName="programId">
                <option value="">Chọn chương trình</option>
                @for (group of programGroups; track group.id) {
                  <optgroup [label]="group.name">
                    @for (program of group.items; track program.id) {
                      <option [value]="program.id">{{ program.name }}</option>
                    }
                  </optgroup>
                }
              </select>
              <mat-error>{{
                c.programId.getError('server') ?? 'Vui lòng chọn chương trình.'
              }}</mat-error>
            </mat-form-field>
          </div>
          <div class="field">
            <label for="level">Trình độ *</label>
            <mat-form-field>
              <select matNativeControl id="level" formControlName="levelId">
                <option value="">Chọn trình độ</option>
                @for (group of levelGroups; track group.id) {
                  <optgroup [label]="group.name">
                    @for (level of group.items; track level.id) {
                      <option [value]="level.id">{{ level.name }}</option>
                    }
                  </optgroup>
                }
              </select>
              <mat-error>{{ c.levelId.getError('server') ?? 'Vui lòng chọn trình độ.' }}</mat-error>
            </mat-form-field>
          </div>
          <div class="field">
            <label for="code">Mã khóa *</label>
            <mat-form-field>
              <input
                matInput
                id="code"
                formControlName="code"
                maxlength="30"
                autocomplete="off"
                [readonly]="!!item"
              />
              @if (item) {
                <mat-hint>Không đổi mã của khóa đã tạo.</mat-hint>
              }
              <mat-error>{{ c.code.getError('server') ?? 'Vui lòng nhập mã khóa.' }}</mat-error>
            </mat-form-field>
          </div>
          <div class="field">
            <label for="name">Tên khóa *</label>
            <mat-form-field>
              <input matInput id="name" formControlName="name" maxlength="150" autocomplete="off" />
              <mat-error>{{ c.name.getError('server') ?? 'Vui lòng nhập tên khóa.' }}</mat-error>
            </mat-form-field>
          </div>
          <div class="field">
            <label for="tuition-fee">Học phí (đ) *</label>
            <mat-form-field>
              <input matInput id="tuition-fee" type="number" min="0" formControlName="tuitionFee" />
              <mat-error>{{
                c.tuitionFee.getError('server') ?? 'Học phí phải là số nguyên từ 0 trở lên.'
              }}</mat-error>
            </mat-form-field>
          </div>
          <div class="field">
            <label for="total-sessions">Số buổi *</label>
            <mat-form-field>
              <input
                matInput
                id="total-sessions"
                type="number"
                min="1"
                formControlName="totalSessions"
              />
              <mat-error>{{
                c.totalSessions.getError('server') ?? 'Số buổi phải là số nguyên từ 1 trở lên.'
              }}</mat-error>
            </mat-form-field>
          </div>
          <div class="field">
            <label for="session-minutes">Số phút mỗi buổi *</label>
            <mat-form-field>
              <input
                matInput
                id="session-minutes"
                type="number"
                min="1"
                formControlName="sessionMinutes"
              />
              <mat-error>{{
                c.sessionMinutes.getError('server') ?? 'Số phút phải là số nguyên từ 1 trở lên.'
              }}</mat-error>
            </mat-form-field>
          </div>
        </div>
        <div class="field">
          <label for="description">Mô tả</label>
          <mat-form-field>
            <textarea
              matInput
              id="description"
              rows="3"
              formControlName="description"
              maxlength="5000"
            ></textarea>
          </mat-form-field>
        </div>
        <app-form-actions [error]="error()" [saving]="saving()" />
      </form>
    </app-dialog-frame>
  `,
  styles: `
    .grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 12px 16px;
      align-items: start;
    }
    @media (min-width: 640px) {
      .grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `,
})
export class CourseForm extends DialogForm<Course> {
  private readonly data = inject<CourseFormData>(MAT_DIALOG_DATA);
  protected readonly item = this.data.item;
  protected readonly doneText = this.item ? 'Đã lưu khóa học.' : 'Đã thêm khóa học.';
  protected readonly programGroups = groupByLanguage(this.data.catalog, this.data.catalog.programs);
  protected readonly levelGroups = groupByLanguage(this.data.catalog, this.data.catalog.levels);

  protected readonly form = inject(NonNullableFormBuilder).group({
    programId: [String(this.item?.programId ?? ''), Validators.required],
    levelId: [String(this.item?.levelId ?? ''), Validators.required],
    code: [this.item?.code ?? '', requiredText(30)],
    name: [this.item?.name ?? '', requiredText(150)],
    tuitionFee: [
      this.item?.tuitionFee ?? (null as number | null),
      [Validators.required, Validators.pattern(/^\d{1,12}$/)],
    ],
    totalSessions: [
      this.item?.totalSessions ?? 24,
      [Validators.required, Validators.min(1), Validators.pattern(/^\d{1,9}$/)],
    ],
    sessionMinutes: [
      this.item?.sessionMinutes ?? 90,
      [Validators.required, Validators.min(1), Validators.pattern(/^\d{1,9}$/)],
    ],
    description: [this.item?.description ?? ''],
  });

  protected override describe(err: ApiError): ApiError {
    return err.code === 'DUPLICATE_VALUE' ? err.with('Mã khóa đã tồn tại.') : err;
  }

  protected send() {
    const value = this.form.getRawValue();
    const body = {
      programId: Number(value.programId),
      levelId: Number(value.levelId),
      code: value.code.trim().toUpperCase(),
      name: value.name.trim(),
      tuitionFee: Number(value.tuitionFee),
      totalSessions: Number(value.totalSessions),
      sessionMinutes: Number(value.sessionMinutes),
      description: value.description.trim() || null,
    };
    return this.item
      ? this.api.patch<Course>(`/courses/${this.item.id}`, changedOnly(this.form, body))
      : this.api.post<Course>('/courses', body);
  }
}
