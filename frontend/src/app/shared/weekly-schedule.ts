import { Component, computed, input } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { Schedule } from '../core/models';

export const WEEKDAYS = [2, 3, 4, 5, 6, 7, 8];
const shortName = (day: number) => (day === 8 ? 'CN' : `T${day}`);
export const weekdayName = (day: number) => (day === 8 ? 'Chủ nhật' : `Thứ ${day}`);

/** Gộp các buổi cùng giờ, theo thứ tự trong tuần. */
function groupByTime(schedules: Schedule[]): { time: string; days: number[] }[] {
  const byTime = new Map<string, number[]>();
  const sorted = [...schedules].sort(
    (a, b) => a.weekday - b.weekday || a.startTime.localeCompare(b.startTime),
  );
  for (const s of sorted) {
    const time = `${s.startTime}–${s.endTime}`;
    byTime.set(time, [...(byTime.get(time) ?? []), s.weekday]);
  }
  return [...byTime].map(([time, days]) => ({ time, days }));
}
const toLine = (group: { time: string; days: number[] }) =>
  `${group.days.map(shortName).join(', ')}: ${group.time}`;

/** Lịch dạng chữ, mỗi khung giờ một dòng: "T2, T4, T6: 18:00–19:30". */
export const scheduleLines = (schedules: Schedule[]): string[] =>
  groupByTime(schedules).map(toLine);

/** Lịch tuần: 7 ô T2 đến CN, ngày có học được tô màu, giờ học ở dưới. */
@Component({
  selector: 'app-weekly-schedule',
  imports: [MatIcon],
  template: `
    <p class="title">Lịch tuần</p>
    <ul class="days" aria-label="Các ngày trong tuần">
      @for (day of days(); track day.short) {
        <li [class.active]="day.active">
          <span aria-hidden="true">{{ day.short }}</span>
          <span class="sr-only">{{ day.full }}: {{ day.active ? 'Có học' : 'Không học' }}</span>
        </li>
      }
    </ul>
    @for (line of hours(); track line) {
      <p class="hours"><mat-icon class="icon-sm">schedule</mat-icon>{{ line }}</p>
    } @empty {
      <p class="hours">Chưa có lịch học</p>
    }
  `,
  styles: `
    :host {
      display: block;
      padding: 10px 12px;
      border-radius: var(--app-radius);
      background: var(--app-panel);
    }
    .title {
      margin-bottom: 8px;
      font-weight: 500;
    }
    .days {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 6px;
      list-style: none;
    }
    li {
      display: grid;
      place-items: center;
      height: 29px;
      border-radius: var(--app-radius);
      background: var(--app-idle);
      color: var(--app-muted);
      font-weight: 500;
    }
    li.active {
      background: var(--app-primary);
      color: #fff;
    }
    .hours {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-top: 8px;
      color: var(--app-muted);
    }
  `,
})
export class WeeklySchedule {
  readonly schedules = input.required<Schedule[]>();

  protected readonly days = computed(() => {
    const active = new Set(this.schedules().map((s) => s.weekday));
    return WEEKDAYS.map((d) => ({
      short: shortName(d),
      full: weekdayName(d),
      active: active.has(d),
    }));
  });

  /** Mọi buổi cùng giờ thì chỉ hiện giờ, vì các ô phía trên đã cho biết ngày. */
  protected readonly hours = computed(() => {
    const groups = groupByTime(this.schedules());
    return groups.length === 1 ? [groups[0].time] : groups.map(toLine);
  });
}
