import { Component, input } from '@angular/core';
import { MatIcon } from '@angular/material/icon';

/** Khối đầu trang công khai: dòng nhỏ, tiêu đề, mô tả và hình minh họa (ẩn dưới 768px). */
@Component({
  selector: 'app-hero',
  imports: [MatIcon],
  template: `
    <img [src]="'images/' + image()" alt="" />
    <div class="text">
      <p class="kicker">
        <mat-icon class="icon-sm">{{ icon() }}</mat-icon>{{ kicker() }}
      </p>
      <h1>{{ heading() }}</h1>
      <ng-content />
    </div>
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      overflow: hidden;
      padding: 24px 20px;
      border: 1px solid var(--app-soft-line);
      border-radius: var(--app-radius);
      background: var(--app-soft);
      color: var(--app-muted);
      font-size: 16px;
    }
    img {
      display: none;
    }
    .text {
      position: relative;
    }
    .kicker {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--app-primary);
      font-size: 14px;
      font-weight: 700;
      letter-spacing: 0.11em;
      text-transform: uppercase;
    }
    h1 {
      margin: 8px 0;
      color: var(--app-ink);
      font-size: 32px;
      font-weight: 700;
      line-height: 1.25;
      letter-spacing: -0.035em;
      overflow-wrap: break-word;
    }
    @media (min-width: 640px) {
      :host {
        padding: 28px 32px;
      }
      h1 {
        font-size: 44px;
      }
    }
    @media (min-width: 768px) {
      img {
        position: absolute;
        right: 0;
        bottom: 0;
        display: block;
        width: 39%;
        height: 100%;
      }
      .text {
        max-width: 59%;
      }
    }
  `,
})
export class Hero {
  readonly heading = input.required<string>();
  readonly kicker = input('Anh · Hàn · Trung');
  readonly icon = input('menu_book');
  readonly image = input('hero.svg');
}
