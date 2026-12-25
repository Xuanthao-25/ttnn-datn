import { Component } from '@angular/core';
import { MatProgressSpinner } from '@angular/material/progress-spinner';

@Component({
  selector: 'app-loading',
  imports: [MatProgressSpinner],
  host: { role: 'status' },
  template: `<mat-spinner diameter="40" aria-hidden="true" /><span class="sr-only"
      >Đang tải dữ liệu…</span
    >`,
  styles: `
    :host {
      display: grid;
      place-items: center;
      min-height: 280px;
    }
  `,
})
export class Loading {}
