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

/** Các màn quản trị đã làm; mục menu không có ở đây thì hiện trang "đang được xây dựng". */
const ADMIN_SCREENS: Record<string, Route['loadComponent']> = {
  'phieu-giu-cho': () => import('./admin/registration-list').then((m) => m.RegistrationList),
  'lop-hoc': () => import('./admin/class-list').then((m) => m.AdminClassList),
  'hoc-vien': () => import('./admin/student-list').then((m) => m.StudentList),
  'khoa-hoc': () => import('./admin/course-list').then((m) => m.AdminCourseList),
  'giao-vien': () => import('./admin/teacher-list').then((m) => m.TeacherList),
  'danh-muc': () => import('./admin/catalog-page').then((m) => m.CatalogPage),
  'tai-khoan': () => import('./admin/account-list').then((m) => m.AccountList),
  'cau-hinh': () => import('./admin/settings').then((m) => m.Settings),
  'thong-ke': () => import('./admin/stats').then((m) => m.Stats),
};

export const routes: Routes = [
  {
    path: 'quan-tri',
    canActivate: [authGuard],
    loadComponent: () => import('./admin/admin-layout').then((m) => m.AdminLayout),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'phieu-giu-cho' },
      ...ADMIN_NAV.map((item) => ({
        ...(ADMIN_SCREENS[item.path]
          ? { path: item.path, title: item.label, loadComponent: ADMIN_SCREENS[item.path] }
          : pending(item.path, item.label)),
        canActivate: item.adminOnly ? [adminGuard] : [],
      })),
      {
        path: 'phieu-giu-cho/tao-moi',
        title: 'Tạo phiếu tại quầy',
        loadComponent: () =>
          import('./admin/registration-create').then((m) => m.RegistrationCreate),
      },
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
      {
        // Không đặt title: tab chỉ hiện tên trung tâm và layout không hiện đường dẫn
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./public/home').then((m) => m.Home),
      },
      {
        path: 'lop-dang-mo',
        title: 'Lớp đang mở',
        loadComponent: () => import('./public/class-list').then((m) => m.ClassList),
      },
      {
        path: 'lop-dang-mo/:id',
        title: 'Chi tiết lớp',
        data: { parent: { label: 'Lớp đang mở', link: '/lop-dang-mo' } },
        loadComponent: () => import('./public/class-detail').then((m) => m.ClassDetail),
      },
      {
        path: 'khoa-hoc',
        title: 'Khóa học',
        loadComponent: () => import('./public/course-list').then((m) => m.CourseList),
      },
      {
        path: 'khoa-hoc/:id',
        title: 'Chi tiết khóa học',
        data: { parent: { label: 'Khóa học', link: '/khoa-hoc' } },
        loadComponent: () => import('./public/course-detail').then((m) => m.CourseDetail),
      },
      {
        path: 'tra-cuu-phieu',
        title: 'Tra cứu phiếu',
        loadComponent: () => import('./public/lookup').then((m) => m.Lookup),
      },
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
