import { Router, UrlTree } from '@angular/router';

export const LOGIN_REASONS = {
  'het-phien': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  'ket-noi': 'Không kiểm tra được phiên đăng nhập. Vui lòng thử lại.',
} as const;
export type LoginReason = keyof typeof LOGIN_REASONS;

/** Chỉ quay lại trang trong khu quản trị sau khi đăng nhập. */
export const isAdminUrl = (url: string | undefined): url is string =>
  !!url && /^\/quan-tri(\/|\?|$)/.test(url);

export function loginUrlTree(router: Router, returnUrl?: string, reason?: LoginReason): UrlTree {
  return router.createUrlTree(['/dang-nhap'], {
    queryParams: { returnUrl: isAdminUrl(returnUrl) ? returnUrl : undefined, lyDo: reason },
  });
}
