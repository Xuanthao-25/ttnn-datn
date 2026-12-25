import { Component, input } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

/** Trang chỉ có thông báo: không có quyền, không tìm thấy, chưa làm. Nội dung lấy từ data của route. */
@Component({
  selector: 'app-message-page',
  imports: [MatButton, MatIcon, RouterLink],
  template: `
    <section class="card">
      <span class="icon"
        ><mat-icon>{{ icon() }}</mat-icon></span
      >
      <h1>{{ heading() }}</h1>
      @if (message()) {
        <p>{{ message() }}</p>
      }
      @if (link()) {
        <a matButton="filled" [routerLink]="link()">{{ linkText() }}</a>
      }
    </section>
  `,
  styles: `
    section {
      display: grid;
      justify-items: center;
      gap: 16px;
      padding: 40px 20px;
      text-align: center;
    }
    .icon {
      display: grid;
      place-items: center;
      width: 56px;
      height: 56px;
      border-radius: var(--app-radius);
      background: var(--app-soft);
      color: var(--app-primary);
    }
    h1 {
      font-size: 20px;
      font-weight: 700;
    }
    p {
      color: var(--app-muted);
    }
  `,
})
export class MessagePage {
  readonly icon = input('info');
  readonly heading = input('');
  readonly message = input('');
  readonly link = input('');
  readonly linkText = input('Quay về');
}
