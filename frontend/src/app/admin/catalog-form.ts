import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { ApiError } from '../core/api-error';
import { Language, Level, Program, ProgramType } from '../core/models';
import { DialogForm, changedOnly } from '../shared/dialog-form';
import { DialogFrame } from '../shared/dialog-frame';
import { FormActions } from '../shared/form-actions';
import { PROGRAM_TYPE_LABELS } from '../shared/labels';
import { requiredText } from '../shared/validators';

/** Tên loại danh mục cũng là đường dẫn của API-07 đến API-09. */
export type CatalogKind = 'languages' | 'programs' | 'levels';
export type CatalogItem = Language | Program | Level;

export const CATALOG_LABELS: Record<CatalogKind, string> = {
  languages: 'Ngôn ngữ',
  programs: 'Chương trình',
  levels: 'Trình độ',
};

export interface CatalogFormData {
  kind: CatalogKind;
  /** Có thì là sửa, không có thì là thêm. */
  item?: CatalogItem;
  languages: Language[];
}

/** Ràng buộc trùng theo cặp (ngôn ngữ, cột): Backend ghép tên hai cột, đổi về ô tương ứng. */
const DUPLICATES: Record<string, [field: string, message: string]> = {
  code: ['code', 'Mã đã tồn tại.'],
  languageIdCode: ['code', 'Ngôn ngữ này đã có trình độ cùng mã.'],
  languageIdName: ['name', 'Ngôn ngữ này đã có chương trình cùng tên.'],
  languageIdRankOrder: ['rankOrder', 'Ngôn ngữ này đã có trình độ cùng thứ tự.'],
};

/** Thêm (API-08) và sửa (API-09) một mục của ba danh mục, chỉ QTV. */
@Component({
  selector: 'app-catalog-form',
  imports: [DialogFrame, FormActions, MatFormFieldModule, MatInput, ReactiveFormsModule],
  template: `
    <app-dialog-frame [heading]="heading" [busy]="saving()">
      <form class="form" [formGroup]="form" (ngSubmit)="submit()">
        @let c = form.controls;
        @if (c.languageId.enabled) {
          <div class="field">
            <label for="language">Ngôn ngữ *</label>
            <mat-form-field>
              <select matNativeControl id="language" formControlName="languageId">
                <option value="">Chọn ngôn ngữ</option>
                @for (language of data.languages; track language.id) {
                  <option [value]="language.id">{{ language.name }}</option>
                }
              </select>
              <mat-error>{{
                c.languageId.getError('server') ?? 'Vui lòng chọn ngôn ngữ.'
              }}</mat-error>
            </mat-form-field>
          </div>
        }
        @if (c.code.enabled) {
          <div class="field">
            <label for="code">Mã *</label>
            <mat-form-field>
              <input
                matInput
                id="code"
                formControlName="code"
                autocomplete="off"
                [maxlength]="codeMax"
              />
              <mat-error>{{ c.code.getError('server') ?? 'Vui lòng nhập mã.' }}</mat-error>
            </mat-form-field>
          </div>
        }
        <div class="field">
          <label for="name">Tên *</label>
          <mat-form-field>
            <input
              matInput
              id="name"
              formControlName="name"
              autocomplete="off"
              [maxlength]="nameMax"
            />
            <mat-error>{{ c.name.getError('server') ?? 'Vui lòng nhập tên.' }}</mat-error>
          </mat-form-field>
        </div>
        @if (c.type.enabled) {
          <div class="field">
            <label for="type">Loại *</label>
            <mat-form-field>
              <select matNativeControl id="type" formControlName="type">
                @for (type of types; track type.value) {
                  <option [value]="type.value">{{ type.label }}</option>
                }
              </select>
            </mat-form-field>
          </div>
        }
        @if (c.rankOrder.enabled) {
          <div class="field">
            <label for="rank-order">Thứ tự *</label>
            <mat-form-field>
              <input matInput id="rank-order" type="number" min="1" formControlName="rankOrder" />
              <mat-hint>Trình độ thấp có số nhỏ, không trùng trong cùng ngôn ngữ.</mat-hint>
              <mat-error>{{
                c.rankOrder.getError('server') ?? 'Thứ tự phải là số nguyên từ 1 trở lên.'
              }}</mat-error>
            </mat-form-field>
          </div>
        }
        <app-form-actions [error]="error()" [saving]="saving()" />
      </form>
    </app-dialog-frame>
  `,
})
export class CatalogForm extends DialogForm<CatalogItem> {
  protected readonly data = inject<CatalogFormData>(MAT_DIALOG_DATA);
  private readonly kind = this.data.kind;
  private readonly item: Partial<Language & Program & Level> | undefined = this.data.item;
  protected readonly heading = `${this.item ? 'Sửa' : 'Thêm'} ${CATALOG_LABELS[this.kind].toLowerCase()}`;
  protected readonly doneText = 'Đã lưu danh mục.';
  protected readonly codeMax = this.kind === 'languages' ? 10 : 20;
  protected readonly nameMax = this.kind === 'languages' ? 50 : 100;
  protected readonly types = Object.entries(PROGRAM_TYPE_LABELS).map(([value, label]) => ({
    value,
    label,
  }));

  protected readonly form = inject(NonNullableFormBuilder).group({
    languageId: [String(this.item?.languageId ?? ''), Validators.required],
    code: [this.item?.code ?? '', requiredText(this.codeMax)],
    name: [this.item?.name ?? '', requiredText(this.nameMax)],
    type: [this.item?.type ?? ('COMMUNICATION' as ProgramType)],
    rankOrder: [
      this.item?.rankOrder ?? (null as number | null),
      [Validators.required, Validators.min(1), Validators.pattern(/^\d{1,9}$/)],
    ],
  });

  constructor() {
    super();
    // Ô không thuộc loại danh mục này thì tắt: không hiện, không kiểm tra, không gửi
    const { languageId, code, type, rankOrder } = this.form.controls;
    if (this.kind === 'languages') languageId.disable();
    if (this.kind === 'programs') code.disable();
    if (this.kind !== 'programs') type.disable();
    if (this.kind !== 'levels') rankOrder.disable();
  }

  protected override describe(err: ApiError): ApiError {
    const match = err.code === 'DUPLICATE_VALUE' && DUPLICATES[err.fields[0]];
    return match ? err.with(match[1], [match[0]]) : err;
  }

  protected send() {
    const value = this.form.value; // không gồm ô đã tắt
    const body: Record<string, unknown> = { ...value, name: value.name!.trim() };
    if (value.languageId) body['languageId'] = Number(value.languageId);
    if (value.code) body['code'] = value.code.trim().toUpperCase();
    return this.item
      ? this.api.patch<CatalogItem>(`/${this.kind}/${this.item.id}`, changedOnly(this.form, body))
      : this.api.post<CatalogItem>(`/${this.kind}`, body);
  }
}
