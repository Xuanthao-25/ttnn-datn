import { Component, booleanAttribute, input } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { CENTER_INFO } from '../core/center-info';

@Component({
  selector: 'app-brand',
  imports: [MatIcon],
  template: `
    <span class="logo"><mat-icon>language</mat-icon></span>
    <span class="name">{{ name }}</span>
  `,
  host: { '[class.small]': 'small()' },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      color: var(--app-ink);
      font-size: 17px;
      font-weight: 700;
      letter-spacing: -0.015em;
    }
    .logo {
      display: grid;
      place-items: center;
      flex: none;
      width: 40px;
      height: 40px;
      border-radius: var(--app-radius);
      background: var(--app-primary);
      color: #fff;
    }
    :host(.small) {
      font-size: 14px;
      .logo {
        width: 32px;
        height: 32px;
      }
      mat-icon {
        width: 18px;
        height: 18px;
        font-size: 18px;
      }
    }
  `,
})
export class Brand {
  readonly small = input(false, { transform: booleanAttribute });
  protected readonly name = CENTER_INFO.name;
}
