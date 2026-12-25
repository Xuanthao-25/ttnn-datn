import { Component, computed, input } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { Catalog, courseTerms } from '../core/catalog';
import { Course } from '../core/models';
import { PROGRAM_TYPE_LABELS, VndPipe } from '../shared/labels';
import { CourseFacts } from './course-facts';

@Component({
  selector: 'app-course-card',
  imports: [CourseFacts, MatButton, MatIcon, RouterLink, VndPipe],
  host: { class: 'card item-card' },
  template: `
    @let c = course();
    <div class="top">
      <div class="who">
        <span class="icon"><mat-icon>menu_book</mat-icon></span>
        <div>
          <p class="code">{{ c.code }}</p>
          <p class="muted">{{ terms().language?.name }}</p>
        </div>
      </div>
      @if (terms().program; as program) {
        <span class="tag">{{ typeLabels[program.type] }}</span>
      }
    </div>
    <h3>{{ c.name }}</h3>
    <app-course-facts [course]="c" [level]="terms().level?.name ?? '—'" />
    <div class="price push">
      <p class="muted">Học phí</p>
      <p class="fee">{{ c.tuitionFee | vnd }}</p>
    </div>
    <a
      matButton="outlined"
      [routerLink]="['/khoa-hoc', c.id]"
      [attr.aria-label]="'Xem chi tiết khóa ' + c.name"
      >Xem chi tiết<mat-icon iconPositionEnd>arrow_forward</mat-icon></a
    >
  `,
  styles: `
    .who {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .icon {
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      border-radius: var(--app-radius);
      background: var(--app-soft);
      color: var(--app-primary);
    }
    .muted {
      color: var(--app-muted);
    }
    .price {
      padding-top: 12px;
      border-top: 1px solid var(--app-line);
    }
    .fee {
      color: var(--app-primary);
      font-size: 20px;
      font-weight: 700;
    }
  `,
})
export class CourseCard {
  readonly course = input.required<Course>();
  readonly catalog = input.required<Catalog>();
  protected readonly typeLabels = PROGRAM_TYPE_LABELS;
  protected readonly terms = computed(() => courseTerms(this.course(), this.catalog()));
}
