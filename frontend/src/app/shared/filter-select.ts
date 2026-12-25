import { Component, input, output } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';

export interface FilterOption {
  value: string | number;
  label: string;
}

let nextId = 0;

/** Ô chọn của bộ lọc. Phát null khi chọn "Tất cả". */
@Component({
  selector: 'app-filter-select',
  imports: [MatFormFieldModule, MatInput],
  host: { class: 'field' },
  template: `
    <label [for]="id">{{ label() }}</label>
    <mat-form-field>
      <select matNativeControl [id]="id" (change)="emit($event)">
        <option value="" [selected]="!value()">{{ allLabel() }}</option>
        @for (option of options(); track option.value) {
          <option [value]="option.value" [selected]="option.value.toString() === value()">
            {{ option.label }}
          </option>
        }
      </select>
    </mat-form-field>
  `,
})
export class FilterSelect {
  readonly label = input.required<string>();
  readonly allLabel = input.required<string>();
  readonly options = input.required<FilterOption[]>();
  readonly value = input<string>();
  readonly valueChange = output<string | null>();
  protected readonly id = `filter-${nextId++}`;

  protected emit(event: Event): void {
    this.valueChange.emit((event.target as HTMLSelectElement).value || null);
  }
}
