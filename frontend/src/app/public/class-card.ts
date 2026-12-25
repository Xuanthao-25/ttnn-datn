import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { PublicClass } from '../core/models';
import { MODE_LABELS } from '../shared/labels';
import { StatusBadge, classBadge } from '../shared/status-badge';
import { WeeklySchedule } from '../shared/weekly-schedule';
import { ClassPrice } from './class-price';

@Component({
  selector: 'app-class-card',
  imports: [ClassPrice, DatePipe, MatButton, MatIcon, RouterLink, StatusBadge, WeeklySchedule],
  host: { class: 'card item-card' },
  template: `
    @let c = item();
    <div class="top">
      <span class="code">{{ c.code }}</span>
      <app-status-badge [status]="status()" />
    </div>
    <h3>{{ c.courseName }}</h3>
    <ul class="facts">
      <li><mat-icon class="icon-sm">person</mat-icon>{{ c.teacherName }}</li>
      <li>
        <mat-icon class="icon-sm">{{
          c.mode === 'ONLINE' ? 'videocam' : 'location_on'
        }}</mat-icon>{{ place() }}
      </li>
      <li>
        <mat-icon class="icon-sm">calendar_today</mat-icon>Khai giảng:
        {{ c.startDate | date: 'dd/MM/yyyy' }}
      </li>
    </ul>
    <app-weekly-schedule class="push" [schedules]="c.schedules" />
    <app-class-price [fee]="c.tuitionFee" [seats]="c.availableSeats" />
    <a
      matButton="outlined"
      [routerLink]="['/lop-dang-mo', c.id]"
      [attr.aria-label]="'Xem chi tiết lớp ' + c.code"
      >Xem chi tiết<mat-icon iconPositionEnd>arrow_forward</mat-icon></a
    >
  `,
})
export class ClassCard {
  readonly item = input.required<PublicClass>();
  protected readonly status = computed(() => classBadge('OPEN', this.item().availableSeats <= 0));
  protected readonly place = computed(() => {
    const { mode, campus } = this.item();
    return campus ? `${MODE_LABELS[mode]} · ${campus}` : MODE_LABELS[mode];
  });
}
