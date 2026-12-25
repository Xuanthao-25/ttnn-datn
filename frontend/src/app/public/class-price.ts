import { Component, input } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { VndPipe } from '../shared/labels';

/** Học phí và số chỗ còn lại của lớp. */
@Component({
  selector: 'app-class-price',
  imports: [MatIcon, VndPipe],
  template: `
    <div>
      <p class="label">Học phí</p>
      <p class="fee">{{ fee() | vnd }}</p>
    </div>
    <p class="seats" [class.full]="seats() <= 0">
      <mat-icon class="icon-sm">group</mat-icon
      >{{ seats() > 0 ? 'Còn ' + seats() + ' chỗ' : 'Hết chỗ' }}
    </p>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 8px;
      padding-top: 12px;
      border-top: 1px solid var(--app-line);
    }
    .label {
      color: var(--app-muted);
    }
    .fee {
      color: var(--app-primary);
      font-size: 20px;
      font-weight: 700;
    }
    .seats {
      display: flex;
      align-items: center;
      gap: 6px;
      color: var(--badge-success-fg);
      font-weight: 500;
    }
    .full {
      color: var(--badge-danger-fg);
    }
  `,
})
export class ClassPrice {
  readonly fee = input.required<number>();
  readonly seats = input.required<number>();
}
