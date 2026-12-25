import { Component, input } from '@angular/core';
import { MatIcon } from '@angular/material/icon';

/** Khối báo không có dữ liệu hoặc lỗi tải; nút hành động đặt bên trong thẻ. */
@Component({
  selector: 'app-empty-state',
  imports: [MatIcon],
  host: { class: 'card' },
  template: `
    <span class="icon"
      ><mat-icon>{{ icon() }}</mat-icon></span
    >
    <h3>{{ heading() }}</h3>
    @if (message()) {
      <p>{{ message() }}</p>
    }
    <ng-content />
  `,
  styles: `
    :host {
      display: grid;
      justify-items: center;
      gap: 12px;
      padding: 40px 20px;
      text-align: center;
    }
    .icon {
      display: grid;
      place-items: center;
      width: 48px;
      height: 48px;
      border-radius: var(--app-radius);
      background: var(--app-soft);
      color: var(--app-primary);
    }
    h3 {
      font-size: 18px;
      font-weight: 700;
    }
    p {
      color: var(--app-muted);
    }
  `,
})
export class EmptyState {
  readonly icon = input('search');
  readonly heading = input.required<string>();
  readonly message = input('');
}
