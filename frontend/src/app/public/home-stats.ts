import { Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { map } from 'rxjs';
import { ApiService } from '../core/api.service';
import { Course, Language, Page, PublicClass } from '../core/models';

/** Ba con số ở trang chủ. Mỗi số tải riêng, một số lỗi thì hai số kia vẫn hiện. */
@Component({
  selector: 'app-home-stats',
  imports: [MatButton, MatIcon],
  template: `
    <h2 class="sr-only">Trung tâm qua các con số</h2>
    <ul class="grid">
      @for (stat of stats; track stat.label) {
        <li class="card">
          <span class="icon-box"
            ><mat-icon>{{ stat.icon }}</mat-icon></span
          >
          <div>
            @if (stat.count.hasValue()) {
              <strong>{{ stat.count.value() }}</strong>
            } @else if (stat.count.error()) {
              <strong aria-hidden="true">—</strong>
            } @else {
              <strong aria-hidden="true">…</strong><span class="sr-only">Đang tải</span>
            }
            <p>{{ stat.label }}</p>
          </div>
          @if (stat.count.error()) {
            <div class="failed">
              <span role="alert">Không tải được</span>
              <button
                matButton
                type="button"
                [attr.aria-label]="'Thử lại: ' + stat.label"
                (click)="stat.count.reload()"
              >
                Thử lại
              </button>
            </div>
          }
        </li>
      }
    </ul>
  `,
  styles: `
    :host {
      display: block;
    }
    ul {
      list-style: none;
    }
    li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 14px;
      padding: 18px;
    }
    strong {
      color: var(--app-primary);
      font-size: 28px;
      line-height: 1.2;
    }
    p,
    .failed {
      color: var(--app-muted);
    }
    .failed {
      display: flex;
      align-items: center;
      gap: 4px;
    }
  `,
})
export class HomeStats {
  private readonly api = inject(ApiService);

  protected readonly stats = [
    {
      icon: 'translate',
      label: 'Ngôn ngữ đào tạo',
      count: rxResource({
        stream: () => this.api.get<Language[]>('/languages').pipe(map((list) => list.length)),
      }),
    },
    {
      icon: 'menu_book',
      label: 'Khóa học',
      count: this.total<Course>('/public/courses'),
    },
    {
      icon: 'school',
      label: 'Lớp đang mở',
      count: this.total<PublicClass>('/public/classes'),
    },
  ];

  /** Chỉ cần meta.total nên lấy 1 dòng. */
  private total<T>(path: string) {
    return rxResource({
      stream: () =>
        this.api.get<Page<T>>(path, { params: { limit: 1 } }).pipe(map((page) => page.meta.total)),
    });
  }
}
