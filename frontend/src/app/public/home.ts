import { Component } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { CENTER_INFO, contactItems } from '../core/center-info';
import { Hero } from './hero';
import { HomeLanguages } from './home-languages';
import { HomeStats } from './home-stats';
import { HomeUpcoming } from './home-upcoming';

/** Trang chủ. Mỗi khối có dữ liệu là một component tự tải và tự báo lỗi. */
@Component({
  selector: 'app-home',
  imports: [HomeLanguages, HomeStats, HomeUpcoming, Hero, MatButton, MatIcon, RouterLink],
  template: `
    <app-hero [heading]="info.name">
      @if (info.description) {
        <p>{{ info.description }}</p>
      }
      <div class="actions">
        <a matButton="filled" routerLink="/lop-dang-mo">Xem lớp đang mở</a>
        <a matButton="outlined" class="white" routerLink="/khoa-hoc">Tìm khóa học</a>
      </div>
    </app-hero>

    <app-home-stats />
    <app-home-languages />
    <app-home-upcoming />

    <section aria-labelledby="steps-title">
      <div class="results-head">
        <h2 id="steps-title">Đăng ký như thế nào</h2>
      </div>
      <ol>
        @for (step of steps; track step.title) {
          <li class="card">
            <span class="icon-box" aria-hidden="true">{{ $index + 1 }}</span>
            <h3>{{ step.title }}</h3>
            <p>{{ step.text }}</p>
            @if ($last) {
              <a matButton="outlined" routerLink="/tra-cuu-phieu"
                ><mat-icon>search</mat-icon>Tra cứu phiếu</a
              >
            }
          </li>
        }
      </ol>
    </section>

    @if (contacts.length) {
      <section aria-labelledby="contact-title">
        <div class="results-head">
          <h2 id="contact-title">Liên hệ</h2>
        </div>
        <dl class="card">
          @for (item of contacts; track item.label) {
            <div>
              <mat-icon>{{ item.icon }}</mat-icon>
              <dt>{{ item.label }}</dt>
              <dd>
                @if (item.href) {
                  <a [href]="item.href">{{ item.value }}</a>
                } @else {
                  {{ item.value }}
                }
              </dd>
            </div>
          }
        </dl>
      </section>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 32px;
    }
    app-home-stats {
      margin-top: -12px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 20px;
    }
    .white {
      background: #fff;
    }
    ol {
      display: grid;
      gap: 16px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 10px;
      padding: 18px;
      a {
        margin-top: auto;
      }
    }
    .icon-box {
      font-size: 18px;
      font-weight: 700;
    }
    h3 {
      font-size: 16px;
      font-weight: 700;
    }
    li p,
    dt {
      color: var(--app-muted);
    }
    dl {
      display: grid;
      gap: 20px;
      padding: 20px;
      div {
        display: grid;
        grid-template-columns: 24px minmax(0, 1fr);
        column-gap: 12px;
      }
      mat-icon {
        grid-row: span 2;
        color: var(--app-primary);
      }
      dd {
        font-weight: 500;
        overflow-wrap: anywhere;
      }
      a {
        color: var(--app-primary);
      }
    }
    @media (min-width: 640px) {
      ol,
      dl {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    @media (min-width: 1024px) {
      ol {
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 20px;
      }
    }
  `,
})
export class Home {
  protected readonly info = CENTER_INFO;
  protected readonly contacts = contactItems(CENTER_INFO);
  // Không ghi số giờ giữ chỗ, vì QTV đổi được
  protected readonly steps = [
    { title: 'Chọn lớp', text: 'Xem lịch học, học phí và số chỗ còn của các lớp đang mở.' },
    {
      title: 'Kiểm tra điều kiện',
      text: 'Bấm "Kiểm tra điều kiện đăng ký" ở trang chi tiết lớp để biết lớp còn nhận đăng ký không.',
    },
    {
      title: 'Liên hệ giữ chỗ',
      text: 'Cung cấp họ tên và số điện thoại cho nhân viên tư vấn để nhận mã phiếu giữ chỗ.',
    },
    {
      title: 'Xác nhận và theo dõi',
      text: 'Xác nhận với trung tâm trước hạn giữ chỗ. Dùng mã phiếu và số điện thoại để xem trạng thái và hạn.',
    },
  ];
}
