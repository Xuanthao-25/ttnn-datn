import { Component, computed, input, output } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { PageMeta } from '../core/models';

/** Phân trang theo meta của API. Trang cha gọi lại API khi nhận pageChange. */
@Component({
  selector: 'app-pagination',
  imports: [MatIcon],
  template: `
    <p>
      Hiển thị <strong>{{ from() }}–{{ to() }}</strong> trong <strong>{{ meta().total }}</strong>
      {{ unit() }}
    </p>
    <nav aria-label="Phân trang">
      <button
        type="button"
        aria-label="Trang trước"
        [disabled]="meta().page <= 1"
        (click)="pageChange.emit(meta().page - 1)"
      >
        <mat-icon>chevron_left</mat-icon>
      </button>
      @for (item of items(); track $index) {
        @if (item === null) {
          <span class="gap" aria-hidden="true">…</span>
        } @else {
          <button
            type="button"
            [class.current]="item === meta().page"
            [attr.aria-label]="'Trang ' + item"
            [attr.aria-current]="item === meta().page ? 'page' : null"
            (click)="go(item)"
          >
            {{ item }}
          </button>
        }
      }
      <button
        type="button"
        aria-label="Trang sau"
        [disabled]="meta().page >= pageCount()"
        (click)="pageChange.emit(meta().page + 1)"
      >
        <mat-icon>chevron_right</mat-icon>
      </button>
    </nav>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      color: var(--app-muted);
    }
    strong {
      color: var(--app-ink);
    }
    nav {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    button {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      border: 1px solid var(--app-line);
      border-radius: var(--app-radius);
      background: #fff;
      color: var(--app-ink);
      font: inherit;
      font-weight: 500;
      cursor: pointer;
    }
    button:hover:enabled {
      background: var(--app-soft);
    }
    button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    button.current,
    button.current:hover {
      border-color: var(--page-current-line);
      background: var(--page-current-bg);
      color: var(--page-current-fg);
    }
    .gap {
      width: 20px;
      text-align: center;
    }
  `,
})
export class Pagination {
  readonly meta = input.required<PageMeta>();
  /** Tên đơn vị sau tổng số, ví dụ "khóa học", "lớp". */
  readonly unit = input('kết quả');
  readonly pageChange = output<number>();

  protected readonly pageCount = computed(() =>
    Math.max(1, Math.ceil(this.meta().total / this.meta().limit)),
  );
  protected readonly from = computed(() => {
    const { page, limit, total } = this.meta();
    const first = (page - 1) * limit + 1;
    return first > total ? 0 : first;
  });
  protected readonly to = computed(() => {
    const { page, limit, total } = this.meta();
    return this.from() ? Math.min(page * limit, total) : 0;
  });

  /** Trang đầu, trang cuối và các trang cạnh trang hiện tại; null là dấu "…". */
  protected readonly items = computed(() => {
    const current = this.meta().page;
    const count = this.pageCount();
    const result: (number | null)[] = [];
    let previous = 0;
    for (let p = 1; p <= count; p++) {
      if (p !== 1 && p !== count && Math.abs(p - current) > 1) continue;
      if (p - previous > 1) result.push(null);
      result.push(p);
      previous = p;
    }
    return result;
  });

  protected go(page: number): void {
    if (page !== this.meta().page) this.pageChange.emit(page);
  }
}
