import { NgTemplateOutlet } from '@angular/common';
import { Component, booleanAttribute, inject, input, signal } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { PageTitleStrategy } from '../core/page-title.strategy';
import { Brand } from '../shared/brand';

@Component({
  selector: 'app-public-layout',
  imports: [
    Brand,
    MatButton,
    MatIcon,
    MatIconButton,
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
  ],
  templateUrl: './public-layout.html',
  styleUrl: './public-layout.scss',
  host: { class: 'theme-public' },
})
export class PublicLayout {
  /** Trang đăng nhập: ẩn menu và đường dẫn. Lấy từ data của route. */
  readonly bare = input(false, { transform: booleanAttribute });

  private readonly page = inject(PageTitleStrategy);
  protected readonly title = this.page.current;
  protected readonly parent = this.page.parent;
  protected readonly menuOpen = signal(false);
  protected readonly year = new Date().getFullYear();
  protected readonly nav = [
    { path: '/khoa-hoc', label: 'Khóa học' },
    { path: '/lop-dang-mo', label: 'Lớp đang mở' },
    { path: '/tra-cuu-phieu', label: 'Tra cứu phiếu' },
  ];
}
