import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { PageTitleStrategy } from '../core/page-title.strategy';
import { Brand } from '../shared/brand';
import { ADMIN_NAV } from './admin-nav';

@Component({
  selector: 'app-admin-layout',
  imports: [
    Brand,
    MatIcon,
    MatIconButton,
    MatMenuModule,
    MatSidenavModule,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
  ],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.scss',
})
export class AdminLayout {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly title = inject(PageTitleStrategy).current;
  protected readonly account = this.auth.account;
  protected readonly wide = toSignal(
    inject(BreakpointObserver)
      .observe('(min-width: 1024px)')
      .pipe(map((state) => state.matches)),
    { initialValue: true },
  );

  protected readonly groups = computed(() => {
    const groups = [{ title: 'Vận hành', items: ADMIN_NAV.filter((i) => !i.adminOnly) }];
    if (this.auth.isAdmin()) {
      groups.push({ title: 'Quản trị', items: ADMIN_NAV.filter((i) => i.adminOnly) });
    }
    return groups;
  });
  protected readonly roleName = computed(() =>
    this.auth.isAdmin() ? 'Quản trị viên' : 'Nhân viên',
  );
  /** Chữ cái đầu của hai từ cuối trong họ tên. */
  protected readonly initials = computed(() =>
    (this.account()?.fullName ?? '')
      .trim()
      .split(/\s+/)
      .slice(-2)
      .map((word) => word.charAt(0).toUpperCase())
      .join(''),
  );

  protected logout(): void {
    this.auth.clearSession();
    void this.router.navigateByUrl('/dang-nhap');
  }
}
