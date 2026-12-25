import { formatDate } from '@angular/common';
import { Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { ApiService } from '../core/api.service';
import { Page, PublicClass } from '../core/models';
import { EmptyState } from '../shared/empty-state';
import { Loading } from '../shared/loading';
import { ClassCard } from './class-card';

/** Lớp còn chỗ, khai giảng từ `today` (YYYY-MM-DD) trở đi, gần nhất đứng trước. */
export function upcomingClasses(classes: PublicClass[], today: string, max = 3): PublicClass[] {
  return classes
    .filter((c) => c.startDate >= today && c.availableSeats > 0)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .slice(0, max);
}

/** Lớp sắp khai giảng. API-29 sắp theo id nên lọc và sắp xếp ở đây; limit 100 là mức tối đa của API. */
@Component({
  selector: 'app-home-upcoming',
  imports: [ClassCard, EmptyState, Loading, MatButton, MatIcon, RouterLink],
  template: `
    <section aria-labelledby="upcoming-title">
      <div class="results-head">
        <h2 id="upcoming-title">Lớp sắp khai giảng</h2>
        <a matButton routerLink="/lop-dang-mo"
          >Xem tất cả lớp đang mở<mat-icon iconPositionEnd>arrow_forward</mat-icon></a
        >
      </div>
      @if (classes.hasValue()) {
        <div class="grid">
          @for (item of classes.value(); track item.id) {
            <app-class-card [item]="item" />
          }
        </div>
        @if (!classes.value().length) {
          <app-empty-state
            icon="event_busy"
            heading="Chưa có lớp sắp khai giảng còn chỗ"
            message="Bạn có thể xem các lớp đang mở hoặc quay lại sau."
          />
        }
      } @else if (classes.error(); as error) {
        <app-empty-state
          icon="error"
          heading="Không tải được lớp sắp khai giảng"
          [message]="error.message"
        >
          <button matButton="outlined" type="button" (click)="classes.reload()">Thử lại</button>
        </app-empty-state>
      } @else {
        <app-loading />
      }
    </section>
  `,
  styles: `
    :host {
      display: block;
    }
  `,
})
export class HomeUpcoming {
  private readonly api = inject(ApiService);
  protected readonly classes = rxResource({
    stream: () =>
      this.api
        .get<Page<PublicClass>>('/public/classes', { params: { limit: 100 } })
        // "Hôm nay" theo giờ Việt Nam, không theo múi giờ của máy khách
        .pipe(
          map((p) =>
            upcomingClasses(p.items, formatDate(Date.now(), 'yyyy-MM-dd', 'en-US', '+0700')),
          ),
        ),
  });
}
