import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, map, of, tap } from 'rxjs';
import { ApiService } from './api.service';
import { Account, LoginResponse } from './models';

export const TOKEN_KEY = 'accessToken';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly _token = signal(sessionStorage.getItem(TOKEN_KEY));
  private readonly _account = signal<Account | null>(null);

  readonly token = this._token.asReadonly();
  readonly account = this._account.asReadonly();
  readonly isAdmin = computed(() => this._account()?.role === 'ADMIN');

  /** API-01 */
  login(email: string, password: string): Observable<Account> {
    return this.api.post<LoginResponse>('/auth/login', { email, password }).pipe(
      tap((res) => {
        sessionStorage.setItem(TOKEN_KEY, res.accessToken);
        this._token.set(res.accessToken);
        this._account.set(res.account);
      }),
      map((res) => res.account),
    );
  }

  /** API-02. Chỉ lưu token, nên sau khi tải lại trang thì vai trò luôn lấy lại từ Backend. */
  loadAccount(): Observable<Account> {
    const current = this._account();
    if (current) return of(current);
    return this.api.get<Account>('/auth/me').pipe(tap((account) => this._account.set(account)));
  }

  /** API-03 */
  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.api.patch<void>('/auth/password', { currentPassword, newPassword });
  }

  /** Tài khoản đang đăng nhập vừa được sửa ở trang Tài khoản. */
  updateAccount(account: Account): void {
    this._account.set(account);
  }

  /** Xóa phiên trên trình duyệt. Backend không có API đăng xuất. */
  clearSession(): void {
    sessionStorage.removeItem(TOKEN_KEY);
    this._token.set(null);
    this._account.set(null);
  }
}
