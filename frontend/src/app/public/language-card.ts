import { Component, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatIcon } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { ApiService } from '../core/api.service';
import { Course, Language, Page } from '../core/models';

/** Thẻ một ngôn ngữ; cả thẻ là liên kết tới trang Khóa học đã lọc sẵn ngôn ngữ đó. */
@Component({
  selector: 'app-language-card',
  imports: [MatIcon, RouterLink],
  template: `
    <a class="card" routerLink="/khoa-hoc" [queryParams]="{ languageId: language().id }">
      <span class="icon-box code" aria-hidden="true">{{ language().code }}</span>
      <span class="text">
        <strong>{{ language().name }}</strong>
        <span>
          @if (count.hasValue()) {
            {{ count.value() ? count.value() + ' khóa học' : 'Chưa có khóa học' }}
          } @else if (count.error()) {
            Chưa tải được số khóa học
          } @else {
            Đang tải…
          }
        </span>
      </span>
      <mat-icon>arrow_forward</mat-icon>
    </a>
  `,
  styles: `
    a {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 18px;
      color: var(--app-muted);
      text-decoration: none;
    }
    a:hover {
      border-color: var(--app-primary);
    }
    .icon-box {
      font-weight: 700;
    }
    .text {
      display: grid;
      flex: 1;
      min-width: 0;
    }
    strong {
      color: var(--app-ink);
      font-size: 18px;
    }
    mat-icon {
      flex: none;
      color: var(--app-primary);
    }
  `,
})
export class LanguageCard {
  private readonly api = inject(ApiService);
  readonly language = input.required<Language>();

  protected readonly count = rxResource({
    params: () => ({ languageId: this.language().id, limit: 1 }),
    stream: ({ params }) =>
      this.api
        .get<Page<Course>>('/public/courses', { params })
        .pipe(map((page) => page.meta.total)),
  });
}
