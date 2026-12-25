import { Component, input } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { Course } from '../core/models';

@Component({
  selector: 'app-course-facts',
  imports: [MatIcon],
  template: `
    <dl>
      <div>
        <dt><mat-icon class="icon-sm">menu_book</mat-icon>Trình độ</dt>
        <dd>{{ level() }}</dd>
      </div>
      <div>
        <dt><mat-icon class="icon-sm">calendar_today</mat-icon>Số buổi</dt>
        <dd>{{ course().totalSessions }} buổi</dd>
      </div>
      <div>
        <dt><mat-icon class="icon-sm">schedule</mat-icon>Thời lượng</dt>
        <dd>{{ course().sessionMinutes }} phút / buổi</dd>
      </div>
    </dl>
  `,
  styles: `
    :host {
      display: block;
      padding: 12px;
      border-radius: var(--app-radius);
      background: var(--app-panel);
    }
    dl {
      display: grid;
      gap: 10px;
    }
    div {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 4px 8px;
    }
    dt {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--app-muted);
    }
    dd {
      font-weight: 500;
    }
  `,
})
export class CourseFacts {
  readonly course = input.required<Course>();
  readonly level = input.required<string>();
}
