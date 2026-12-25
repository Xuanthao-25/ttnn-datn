import { Component, input, output } from '@angular/core';
import { Registration } from '../core/models';
import { VnTimePipe } from '../shared/labels';
import { StatusBadge } from '../shared/status-badge';

/** Bảng phiếu trong hồ sơ học viên (hiện lớp) và trong chi tiết lớp (hiện học viên). */
@Component({
  selector: 'app-registration-table',
  imports: [StatusBadge, VnTimePipe],
  template: `
    @if (items().length) {
      <table class="data-table">
        <thead>
          <tr>
            <th scope="col">Mã phiếu</th>
            <th scope="col">{{ column() === 'class' ? 'Lớp' : 'Học viên' }}</th>
            <th scope="col">Trạng thái</th>
            <th scope="col">Hạn giữ chỗ</th>
          </tr>
        </thead>
        <tbody>
          @for (r of items(); track r.id) {
            <tr>
              <td data-label="Mã phiếu">
                <button type="button" class="link" (click)="opened.emit(r)">{{ r.code }}</button>
              </td>
              <td [attr.data-label]="column() === 'class' ? 'Lớp' : 'Học viên'">
                <span>{{ column() === 'class' ? r.classCode : r.contactFullName }}</span>
              </td>
              <td data-label="Trạng thái"><app-status-badge [status]="r.status" /></td>
              <td data-label="Hạn giữ chỗ">
                <span class="muted">{{ r.expiresAt | vnTime }}</span>
              </td>
            </tr>
          }
        </tbody>
      </table>
    } @else {
      <p>{{ emptyText() }}</p>
    }
  `,
  styles: `
    p {
      padding: 16px 20px;
      border-top: 1px solid var(--app-line);
      color: var(--app-muted);
    }
  `,
})
export class RegistrationTable {
  readonly items = input.required<Registration[]>();
  readonly column = input.required<'class' | 'student'>();
  readonly emptyText = input('Chưa có phiếu nào.');
  readonly opened = output<Registration>();
}
