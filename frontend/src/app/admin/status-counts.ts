import { Component, inject, input, output } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatIcon } from '@angular/material/icon';
import { map } from 'rxjs';
import { ApiService } from '../core/api.service';
import { Page, Registration, RegistrationStatus } from '../core/models';
import { statusLabel } from '../shared/status-badge';

const CARDS: { status: RegistrationStatus; icon: string; tone: string }[] = [
  { status: 'HOLD', icon: 'schedule', tone: 'pending' },
  { status: 'CONFIRMED', icon: 'check_circle', tone: 'success' },
  { status: 'CANCELLED', icon: 'cancel', tone: 'neutral' },
  { status: 'EXPIRED', icon: 'error', tone: 'danger' },
];

/** Bốn ô đếm phiếu trên toàn hệ thống, lấy meta.total của API-33. Bấm để lọc, bấm lại để bỏ lọc. */
@Component({
  selector: 'app-status-counts',
  imports: [MatIcon],
  template: `
    @for (card of cards; track card.status) {
      <button
        type="button"
        class="card"
        [attr.aria-pressed]="selected() === card.status"
        (click)="selectedChange.emit(selected() === card.status ? null : card.status)"
      >
        <span class="icon {{ card.tone }}"
          ><mat-icon>{{ card.icon }}</mat-icon></span
        >
        <span>
          <span class="label">{{ card.label }}</span>
          <strong>{{
            card.total.hasValue() ? card.total.value() : card.total.error() ? '—' : '…'
          }}</strong>
          @if (card.total.error()) {
            <span class="sr-only">Không tải được số phiếu</span>
          }
        </span>
      </button>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-bottom: 24px;
    }
    button {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      min-height: 97px;
      padding: 12px;
      color: inherit;
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    button:hover,
    button[aria-pressed='true'] {
      border-color: var(--app-primary);
    }
    button[aria-pressed='true'] {
      box-shadow: inset 0 0 0 1px var(--app-primary);
    }
    .icon {
      display: grid;
      flex: none;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: var(--app-radius);
    }
    .pending {
      background: var(--badge-pending-bg);
      color: var(--badge-pending-fg);
    }
    .success {
      background: var(--badge-success-bg);
      color: var(--badge-success-fg);
    }
    .neutral {
      background: var(--badge-neutral-bg);
      color: var(--badge-neutral-fg);
    }
    .danger {
      background: var(--badge-danger-bg);
      color: var(--badge-danger-fg);
    }
    .label {
      display: block;
      color: var(--app-muted);
      font-weight: 500;
    }
    strong {
      font-size: 27px;
      line-height: 32px;
    }
    @media (min-width: 640px) {
      button {
        gap: 12px;
        padding: 16px;
      }
      .icon {
        width: 44px;
        height: 44px;
      }
    }
    @media (min-width: 1280px) {
      :host {
        grid-template-columns: repeat(4, 1fr);
        gap: 16px;
      }
    }
  `,
})
export class StatusCounts {
  private readonly api = inject(ApiService);
  readonly selected = input<string>();
  readonly selectedChange = output<RegistrationStatus | null>();

  protected readonly cards = CARDS.map((card) => ({
    ...card,
    label: statusLabel(card.status),
    total: rxResource({
      stream: () =>
        this.api
          .get<Page<Registration>>('/registrations', { params: { status: card.status, limit: 1 } })
          .pipe(map((page) => page.meta.total)),
    }),
  }));

  reload(): void {
    for (const card of this.cards) card.total.reload();
  }
}
