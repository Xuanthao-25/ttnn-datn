import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { ApiService } from '../core/api.service';
import { StatsOverview } from '../core/models';
import { EmptyState } from '../shared/empty-state';
import { Loading } from '../shared/loading';
import { PageHeader } from '../shared/page-header';
import { StatusBadge } from '../shared/status-badge';

const STATUSES = ['HOLD', 'CONFIRMED', 'CANCELLED', 'EXPIRED'] as const;

const percent = new Intl.NumberFormat('vi-VN', { style: 'percent', maximumFractionDigits: 1 });

/** Thống kê tổng quan (API-46), chỉ QTV. */
@Component({
  selector: 'app-stats',
  imports: [EmptyState, Loading, MatButton, MatIcon, PageHeader, StatusBadge],
  template: `
    <app-page-header
      heading="Thống kê"
      description="Tổng quan hoạt động giữ chỗ và tình trạng lớp học."
    />
    @if (stats.hasValue()) {
      <dl class="metrics">
        @for (metric of metrics(); track metric.label) {
          <div class="card">
            <mat-icon>{{ metric.icon }}</mat-icon>
            <dt>{{ metric.label }}</dt>
            <dd>{{ metric.value }}</dd>
          </div>
        }
      </dl>
      <section class="card chart" aria-labelledby="chart-title">
        <h2 id="chart-title">Số phiếu theo trạng thái</h2>
        <p>Tổng cộng {{ total() }} phiếu</p>
        <ul>
          @for (bar of bars(); track bar.status) {
            <li>
              <div class="plot">
                <strong>{{ bar.count }}</strong>
                <div
                  class="bar {{ bar.status }}"
                  aria-hidden="true"
                  [style.height.%]="bar.height"
                ></div>
              </div>
              <app-status-badge [status]="bar.status" />
            </li>
          }
        </ul>
      </section>
    } @else if (stats.error(); as err) {
      <app-empty-state icon="error" heading="Không tải được thống kê" [message]="err.message">
        <button matButton="outlined" type="button" (click)="stats.reload()">Thử lại</button>
      </app-empty-state>
    } @else {
      <app-loading />
    }
  `,
  styles: `
    .metrics {
      display: grid;
      gap: 12px;
    }
    .metrics > div {
      display: grid;
      grid-template-columns: auto 1fr;
      align-items: center;
      column-gap: 12px;
      padding: 16px;
    }
    .metrics mat-icon {
      display: grid;
      grid-row: span 2;
      place-items: center;
      width: 44px;
      height: 44px;
      border-radius: var(--app-radius);
      background: var(--app-soft);
      color: var(--app-primary);
    }
    dt,
    .chart > p {
      color: var(--app-muted);
    }
    dd {
      font-size: 24px;
      font-weight: 700;
      line-height: 32px;
    }
    .chart {
      margin-top: 20px;
      padding: 20px;
    }
    h2 {
      font-size: 18px;
      font-weight: 700;
    }
    .chart > p {
      margin-top: 4px;
    }
    ul {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 4px;
      margin-top: 20px;
      list-style: none;
    }
    li {
      display: grid;
      justify-items: center;
      align-content: start;
      gap: 8px;
    }
    .plot {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
      gap: 4px;
      width: 100%;
      height: 180px;
      border-bottom: 1px solid var(--app-line);
    }
    .bar {
      width: 75%;
      max-width: 96px;
      min-height: 2px;
      border-radius: var(--app-radius) var(--app-radius) 0 0;
    }
    .HOLD {
      background: var(--chart-pending);
    }
    .CONFIRMED {
      background: var(--chart-success);
    }
    .CANCELLED {
      background: var(--chart-neutral);
    }
    .EXPIRED {
      background: var(--chart-danger);
    }
    @media (max-width: 639.98px) {
      .chart {
        padding: 16px 12px;
      }
      app-status-badge {
        padding: 4px;
        font-size: 11px;
        white-space: normal;
        text-align: center;
      }
      app-status-badge::before {
        display: none;
      }
    }
    @media (min-width: 640px) {
      .metrics {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
      ul {
        gap: 16px;
      }
    }
  `,
})
export class Stats {
  private readonly api = inject(ApiService);

  protected readonly stats = rxResource({
    stream: () => this.api.get<StatsOverview>('/stats/overview'),
  });

  private readonly counts = computed(() => {
    const byStatus = this.stats.hasValue() ? this.stats.value().registrationsByStatus : {};
    return STATUSES.map((status) => ({ status, count: byStatus[status] ?? 0 }));
  });
  protected readonly total = computed(() => this.counts().reduce((sum, c) => sum + c.count, 0));
  protected readonly bars = computed(() => {
    const max = Math.max(1, ...this.counts().map((c) => c.count));
    // Cột cao nhất chiếm 80% khung, phần còn lại dành cho con số phía trên
    return this.counts().map((c) => ({ ...c, height: (80 * c.count) / max }));
  });
  protected readonly metrics = computed(() => {
    if (!this.stats.hasValue()) return [];
    const { fullClasses, expiredRate, handedOffConversations } = this.stats.value();
    return [
      { label: 'Lớp đủ chỗ', value: fullClasses, icon: 'school' },
      { label: 'Tỷ lệ phiếu hết hạn', value: percent.format(expiredRate), icon: 'schedule' },
      { label: 'Hội thoại đã chuyển nhân viên', value: handedOffConversations, icon: 'group' },
    ];
  });
}
