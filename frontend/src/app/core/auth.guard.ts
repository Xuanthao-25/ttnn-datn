import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { Observable, catchError, map, of } from 'rxjs';
import { toApiError } from './api-error';
import { AuthService } from './auth.service';
import { loginUrlTree } from './login-redirect';
import { Account } from './models';

export const FORBIDDEN_URL = '/quan-tri/khong-co-quyen';

function withAccount(
  url: string,
  decide: (account: Account, router: Router) => true | UrlTree,
): UrlTree | Observable<true | UrlTree> {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.token()) return loginUrlTree(router, url);
  return auth.loadAccount().pipe(
    map((account) => decide(account, router)),
    catchError((err) =>
      of(loginUrlTree(router, url, toApiError(err).status === 401 ? 'het-phien' : 'ket-noi')),
    ),
  );
}

/** Phải đăng nhập (NV hoặc QTV). */
export const authGuard: CanActivateFn = (_route, state) => withAccount(state.url, () => true);

/** Chỉ QTV; nhân viên được đưa tới trang không có quyền. */
export const adminGuard: CanActivateFn = (_route, state) =>
  withAccount(state.url, (account, router) =>
    account.role === 'ADMIN' ? true : router.parseUrl(FORBIDDEN_URL),
  );
