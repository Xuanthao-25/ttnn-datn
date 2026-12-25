import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { isNotFound } from '../core/api-error';
import { ApiService } from '../core/api.service';
import { PublicClass } from '../core/models';
import { EmptyState } from '../shared/empty-state';
import { MODE_LABELS } from '../shared/labels';
import { Loading } from '../shared/loading';
import { StatusBadge, classBadge } from '../shared/status-badge';
import { WeeklySchedule } from '../shared/weekly-schedule';
import { ClassPrice } from './class-price';
import { Hero } from './hero';
import { RegistrationCheck } from './registration-check';

/** Chi tiết lớp (API-30). */
@Component({
  selector: 'app-class-detail',
  imports: [
    ClassPrice,
    DatePipe,
    EmptyState,
    Hero,
    Loading,
    MatButton,
    MatIcon,
    RegistrationCheck,
    RouterLink,
    StatusBadge,
    WeeklySchedule,
  ],
  template: `
    @if (detail.hasValue()) {
      @let c = detail.value();
      <app-hero kicker="Chi tiết lớp" [heading]="c.courseName">
        <p class="sub">
          <span class="code">{{ c.code }}</span>
          <app-status-badge [status]="badge(c)" />
        </p>
      </app-hero>
      <div class="two-columns">
        <section class="card panel" aria-labelledby="facts-title">
          <h2 id="facts-title">Thông tin lớp</h2>
          <dl>
            @for (fact of facts(); track fact.label) {
              <div>
                <mat-icon class="icon-sm">{{ fact.icon }}</mat-icon>
                <div>
                  <dt>{{ fact.label }}</dt>
                  <dd>{{ fact.value }}</dd>
                </div>
              </div>
            }
            <div>
              <mat-icon class="icon-sm">calendar_today</mat-icon>
              <div>
                <dt>Ngày khai giảng</dt>
                <dd>{{ c.startDate | date: 'dd/MM/yyyy' }}</dd>
              </div>
            </div>
          </dl>
          <app-weekly-schedule [schedules]="c.schedules" />
          <app-class-price [fee]="c.tuitionFee" [seats]="c.availableSeats" />
        </section>
        <app-registration-check [classId]="c.id" />
      </div>
    } @else if (detail.error(); as error) {
      @if (isNotFound(error)) {
        <app-empty-state
          icon="search_off"
          heading="Không tìm thấy lớp học"
          message="Lớp không tồn tại hoặc hiện không mở đăng ký."
        />
      } @else {
        <app-empty-state icon="error" heading="Không tải được lớp học" [message]="error.message">
          <button matButton="outlined" type="button" (click)="detail.reload()">Thử lại</button>
        </app-empty-state>
      }
    } @else {
      <app-loading />
    }
    <a matButton class="back" routerLink="/lop-dang-mo"
      ><mat-icon>chevron_left</mat-icon>Quay lại danh sách lớp</a
    >
  `,
  styles: `
    .sub {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
      font-size: 14px;
    }
    dl {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px 12px;
      margin: 16px 0;
      > div {
        display: flex;
        gap: 8px;
        min-width: 0;
      }
      mat-icon {
        flex: none;
        color: var(--app-primary);
      }
    }
    dt {
      color: var(--app-muted);
    }
    dd {
      font-weight: 500;
      overflow-wrap: anywhere;
    }
    app-class-price {
      margin-top: 16px;
    }
  `,
})
export class ClassDetail {
  private readonly api = inject(ApiService);
  /** Lấy từ địa chỉ trang. */
  readonly id = input.required<string>();

  protected readonly detail = rxResource({
    params: () => this.id(),
    stream: ({ params: id }) =>
      this.api.get<PublicClass>(`/public/classes/${encodeURIComponent(id)}`),
  });
  protected readonly isNotFound = isNotFound;
  protected readonly badge = (c: PublicClass) => classBadge('OPEN', c.availableSeats <= 0);

  protected readonly facts = computed(() => {
    if (!this.detail.hasValue()) return [];
    const c = this.detail.value();
    return [
      { icon: 'person', label: 'Giáo viên', value: c.teacherName },
      {
        icon: c.mode === 'ONLINE' ? 'videocam' : 'menu_book',
        label: 'Hình thức',
        value: MODE_LABELS[c.mode],
      },
      { icon: 'location_on', label: 'Cơ sở', value: c.campus ?? 'Không áp dụng' },
    ];
  });
}
