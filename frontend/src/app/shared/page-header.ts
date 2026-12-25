import { Component, input } from '@angular/core';

/** Tiêu đề và mô tả đầu trang quản trị; nút hành động đặt bên trong thẻ. */
@Component({
  selector: 'app-page-header',
  template: `
    <div>
      <h1>{{ heading() }}</h1>
      @if (description()) {
        <p>{{ description() }}</p>
      }
    </div>
    <ng-content />
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 24px;
    }
    h1 {
      font-size: 28px;
      font-weight: 700;
      line-height: 1.25;
      letter-spacing: -0.025em;
    }
    p {
      margin-top: 6px;
      color: var(--app-muted);
      font-size: 15px;
      line-height: 24px;
    }
    @media (min-width: 640px) {
      h1 {
        font-size: 32px;
      }
    }
  `,
})
export class PageHeader {
  readonly heading = input.required<string>();
  readonly description = input('');
}
