import { Component, computed, input } from '@angular/core';
import { ClassStatus } from '../core/models';

const STATUSES = {
  // Phiếu giữ chỗ
  HOLD: ['Đang giữ chỗ', 'pending'],
  CONFIRMED: ['Đã xác nhận', 'success'],
  CANCELLED: ['Đã hủy', 'neutral'],
  EXPIRED: ['Hết hạn', 'danger'],
  // Lớp học. FULL không có trong API, suy ra bằng classBadge()
  UPCOMING: ['Sắp mở', 'info'],
  OPEN: ['Đang mở', 'success'],
  FULL: ['Đủ chỗ', 'danger'],
  CLOSED: ['Đã đóng', 'neutral'],
  // Các giá trị isActive
  COURSE_VISIBLE: ['Đang hiện', 'success'],
  COURSE_HIDDEN: ['Đang ẩn', 'neutral'],
  TEACHER_ACTIVE: ['Đang hoạt động', 'success'],
  TEACHER_INACTIVE: ['Ngừng hoạt động', 'neutral'],
  ACCOUNT_ACTIVE: ['Hoạt động', 'success'],
  ACCOUNT_LOCKED: ['Đã khóa', 'danger'],
} as const;

export type BadgeStatus = keyof typeof STATUSES;

export const statusLabel = (status: BadgeStatus): string => STATUSES[status][0];

/** Lớp OPEN đã hết chỗ thì hiện "Đủ chỗ"; trạng thái khác giữ nguyên. */
export const classBadge = (status: ClassStatus, isFull: boolean): BadgeStatus =>
  status === 'OPEN' && isFull ? 'FULL' : status;

@Component({
  selector: 'app-status-badge',
  template: `{{ label() }}`,
  host: { '[class]': 'tone()' },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: var(--badge-radius);
      font-size: 12px;
      font-weight: var(--badge-weight);
      line-height: 16px;
      white-space: nowrap;
    }
    :host::before {
      content: '';
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: currentColor;
    }
    :host(.pending) {
      background: var(--badge-pending-bg);
      color: var(--badge-pending-fg);
    }
    :host(.success) {
      background: var(--badge-success-bg);
      color: var(--badge-success-fg);
    }
    :host(.danger) {
      background: var(--badge-danger-bg);
      color: var(--badge-danger-fg);
    }
    :host(.info) {
      background: var(--badge-info-bg);
      color: var(--badge-info-fg);
    }
    :host(.neutral) {
      background: var(--badge-neutral-bg);
      color: var(--badge-neutral-fg);
    }
  `,
})
export class StatusBadge {
  readonly status = input.required<BadgeStatus>();
  protected readonly label = computed(() => STATUSES[this.status()][0]);
  protected readonly tone = computed(() => STATUSES[this.status()][1]);
}
