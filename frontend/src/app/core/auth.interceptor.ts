import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { API_BASE_URL, isPublicRequest } from './api.config';
import { AuthService } from './auth.service';
import { loginUrlTree } from './login-redirect';

/** Gắn JWT cho API nội bộ; gặp 401 thì xóa phiên và về trang đăng nhập. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const baseUrl = inject(API_BASE_URL);
  // Không gửi token ra địa chỉ khác Backend hoặc tới API công khai
  if (!req.url.startsWith(`${baseUrl}/`) || isPublicRequest(req, baseUrl)) return next(req);

  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.token();
  const outgoing = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(outgoing).pipe(
    tap({
      error: (err: unknown) => {
        // Bỏ qua 401 của phiên cũ: phiên đã được xóa, hoặc người dùng vừa đăng nhập lại
        if (!(err instanceof HttpErrorResponse) || err.status !== 401 || auth.token() !== token)
          return;
        auth.clearSession();
        const url = router.currentNavigation()?.extractedUrl.toString() ?? router.url;
        void router.navigateByUrl(loginUrlTree(router, url, 'het-phien'));
      },
    }),
  );
};
