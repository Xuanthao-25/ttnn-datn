import { Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { isNotFound } from '../core/api-error';
import { ApiService } from '../core/api.service';
import { catalogResource, courseTerms } from '../core/catalog';
import { Course, Page, PublicClass } from '../core/models';
import { EmptyState } from '../shared/empty-state';
import { PROGRAM_TYPE_LABELS, VndPipe } from '../shared/labels';
import { Loading } from '../shared/loading';
import { ClassCard } from './class-card';
import { CourseFacts } from './course-facts';
import { Hero } from './hero';

/** Chi tiết khóa học (API-28) và các lớp đang mở của khóa (API-29). */
@Component({
  selector: 'app-course-detail',
  imports: [
    ClassCard,
    CourseFacts,
    EmptyState,
    Hero,
    Loading,
    MatButton,
    MatIcon,
    RouterLink,
    VndPipe,
  ],
  template: `
    @if (error(); as err) {
      @if (isNotFound(err)) {
        <app-empty-state
          icon="search_off"
          heading="Không tìm thấy khóa học"
          message="Khóa học không tồn tại hoặc hiện không mở."
        />
      } @else {
        <app-empty-state icon="error" heading="Không tải được khóa học" [message]="err.message">
          <button matButton="outlined" type="button" (click)="retry()">Thử lại</button>
        </app-empty-state>
      }
    } @else if (course.hasValue() && terms()) {
      @let c = course.value();
      <app-hero kicker="Chi tiết khóa học" [heading]="c.name">
        <p class="sub">
          <span class="code">{{ c.code }}</span>
          <span aria-hidden="true">·</span>{{ terms()?.language?.name }}
        </p>
      </app-hero>
      <section class="card panel info" aria-labelledby="info-title">
        <div>
          <h2 id="info-title">Thông tin khóa học</h2>
          @if (c.description) {
            <p class="description">{{ c.description }}</p>
          }
          <dl>
            <div>
              <dt>Chương trình</dt>
              <dd>
                <span class="tag">{{ programType() }}</span>
              </dd>
            </div>
            <div>
              <dt>Học phí</dt>
              <dd class="fee">{{ c.tuitionFee | vnd }}</dd>
            </div>
          </dl>
        </div>
        <app-course-facts [course]="c" [level]="terms()?.level?.name ?? '—'" />
      </section>

      <section class="results" aria-labelledby="classes-title">
        <div class="results-head">
          <h2 id="classes-title">Các lớp đang mở của khóa này</h2>
          @if (classes.hasValue()) {
            <p>
              <strong>{{ classes.value().meta.total }}</strong> lớp đang mở
            </p>
          }
        </div>
        @if (classes.hasValue()) {
          <div class="grid">
            @for (item of classes.value().items; track item.id) {
              <app-class-card [item]="item" />
            }
          </div>
          @if (!classes.value().items.length) {
            <app-empty-state
              icon="event_busy"
              heading="Khóa này chưa có lớp nào đang mở"
              message="Bạn có thể xem các lớp khác đang mở tại trung tâm."
            >
              <a matButton="outlined" routerLink="/lop-dang-mo">Xem các lớp đang mở</a>
            </app-empty-state>
          }
        } @else if (classes.error(); as err) {
          <app-empty-state
            icon="error"
            heading="Không tải được danh sách lớp"
            [message]="err.message"
          >
            <button matButton="outlined" type="button" (click)="classes.reload()">Thử lại</button>
          </app-empty-state>
        } @else {
          <app-loading />
        }
      </section>
    } @else {
      <app-loading />
    }
    <a matButton class="back" routerLink="/khoa-hoc"
      ><mat-icon>chevron_left</mat-icon>Quay lại danh sách khóa học</a
    >
  `,
  styles: `
    .sub {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 10px;
      font-size: 14px;
    }
    .info {
      display: grid;
      gap: 20px;
      align-items: start;
      margin-top: 20px;
    }
    h2 {
      font-size: 20px;
      font-weight: 700;
    }
    .description {
      margin-top: 8px;
      color: var(--app-muted);
      font-size: 16px;
      white-space: pre-line;
    }
    dl {
      display: flex;
      flex-wrap: wrap;
      gap: 12px 32px;
      margin-top: 16px;
    }
    dt {
      color: var(--app-muted);
    }
    dd {
      margin-top: 4px;
    }
    .fee {
      color: var(--app-primary);
      font-size: 20px;
      font-weight: 700;
    }
    @media (min-width: 768px) {
      .info {
        grid-template-columns: 3fr 2fr;
      }
    }
  `,
})
export class CourseDetail {
  private readonly api = inject(ApiService);
  /** Lấy từ địa chỉ trang. */
  readonly id = input.required<string>();

  protected readonly catalog = catalogResource();
  protected readonly course = rxResource({
    params: () => this.id(),
    stream: ({ params: id }) => this.api.get<Course>(`/public/courses/${encodeURIComponent(id)}`),
  });
  /** Chờ có khóa học rồi mới tải lớp. limit 100 là mức tối đa của API. */
  protected readonly classes = rxResource({
    params: () => (this.course.hasValue() ? this.course.value().id : undefined),
    stream: ({ params: courseId }) =>
      this.api.get<Page<PublicClass>>('/public/classes', { params: { courseId, limit: 100 } }),
  });

  protected readonly isNotFound = isNotFound;
  protected readonly error = computed(() => this.course.error() ?? this.catalog.error());
  protected readonly terms = computed(() =>
    this.course.hasValue() && this.catalog.hasValue()
      ? courseTerms(this.course.value(), this.catalog.value())
      : null,
  );
  protected readonly programType = computed(() => {
    const program = this.terms()?.program;
    return program ? PROGRAM_TYPE_LABELS[program.type] : '—';
  });

  protected retry(): void {
    if (this.course.error()) this.course.reload();
    if (this.catalog.error()) this.catalog.reload();
  }
}
