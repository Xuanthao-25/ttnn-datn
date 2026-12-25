import { Route, Routes } from '@angular/router';
import { ADMIN_NAV } from './admin/admin-nav';
import { adminGuard, authGuard } from './core/auth.guard';

const messagePage = () => import('./shared/message-page').then((m) => m.MessagePage);
const publicLayout = () => import('./public/public-layout').then((m) => m.PublicLayout);

/** Giữ chỗ cho màn hình chưa làm, để menu và phân quyền chạy được. Thay bằng loadComponent khi làm tới. */
const pending = (path: string, title: string): Route => ({
  path,
  title,
  loadComponent: messagePage,
  data: { icon: 'construction', heading: title, message: 'Màn hình này đang được xây dựng.' },
});

export const routes: Routes = [
  {
    path: 'quan-tri',
    canActivate: [authGuard],
    loadComponent: () => import('./admin/admin-layout').then((m) => m.AdminLayout),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'phieu-giu-cho' },
      ...ADMIN_NAV.map((item) => ({
        ...pending(item.path, item.label),
        canActivate: item.adminOnly ? [adminGuard] : [],
      })),
      {
        path: 'doi-mat-khau',
        title: 'Đổi mật khẩu',
        loadComponent: () => import('./admin/change-password').then((m) => m.ChangePassword),
      },
      {
        path: 'khong-co-quyen',
        title: 'Không có quyền truy cập',
        loadComponent: messagePage,
        data: {
          icon: 'shield_lock',
          heading: 'Bạn không có quyền truy cập trang này',
          link: '/quan-tri/phieu-giu-cho',
          linkText: 'Quay về',
        },
      },
    ],
  },
  {
    path: 'dang-nhap',
    title: 'Đăng nhập nhân viên',
    loadComponent: publicLayout,
    data: { bare: true },
    children: [{ path: '', loadComponent: () => import('./admin/login').then((m) => m.Login) }],
  },
  {
    path: '',
    loadComponent: publicLayout,
    children: [
      { ...pending('', 'Lớp đang mở'), pathMatch: 'full' },
      pending('khoa-hoc', 'Khóa học'),
      pending('tra-cuu-phieu', 'Tra cứu phiếu'),
      {
        path: '**',
        title: 'Không tìm thấy trang',
        loadComponent: messagePage,
        data: {
          icon: 'search_off',
          heading: 'Không tìm thấy trang',
          link: '/',
          linkText: 'Về trang chủ',
        },
      },
    ],
  },
];
