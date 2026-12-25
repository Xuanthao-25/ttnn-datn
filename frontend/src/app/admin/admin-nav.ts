export interface AdminNavItem {
  path: string;
  label: string;
  icon: string;
  adminOnly: boolean;
}

const item = (path: string, label: string, icon: string, adminOnly = false): AdminNavItem => ({
  path,
  label,
  icon,
  adminOnly,
});

/** Nguồn duy nhất cho menu và phân quyền trang: mục adminOnly bị ẩn với NV và được adminGuard chặn. */
export const ADMIN_NAV: AdminNavItem[] = [
  item('phieu-giu-cho', 'Phiếu giữ chỗ', 'confirmation_number'),
  item('lop-hoc', 'Lớp học', 'school'),
  item('hoc-vien', 'Học viên', 'group'),
  item('khoa-hoc', 'Khóa học', 'menu_book'),
  item('giao-vien', 'Giáo viên', 'co_present'),
  item('danh-muc', 'Danh mục', 'grid_view', true),
  item('tai-khoan', 'Tài khoản', 'verified_user', true),
  item('cau-hinh', 'Cấu hình', 'settings', true),
  item('thong-ke', 'Thống kê', 'bar_chart', true),
];
