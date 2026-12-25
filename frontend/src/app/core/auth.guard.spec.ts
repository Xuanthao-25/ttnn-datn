import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { Observable, firstValueFrom, isObservable, of } from 'rxjs';
import { API_BASE_URL } from './api.config';
import { adminGuard, authGuard } from './auth.guard';
import { TOKEN_KEY } from './auth.service';
import { Role } from './models';

function setup(token?: string) {
  sessionStorage.clear();
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: API_BASE_URL, useValue: '/api' },
    ],
  });
  return TestBed.inject(HttpTestingController);
}

/** Chạy guard, trả true hoặc địa chỉ được chuyển tới. */
function run(guard: CanActivateFn, url: string): Promise<true | string> {
  const result = TestBed.runInInjectionContext(() =>
    guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
  );
  const result$ = (isObservable(result) ? result : of(result)) as Observable<true | UrlTree>;
  return firstValueFrom(result$).then((r) => (r === true ? true : r.toString()));
}

const flushMe = (http: HttpTestingController, role: Role) =>
  http.expectOne('/api/auth/me').flush({ id: 1, role });

describe('guard', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    sessionStorage.clear();
  });

  for (const [name, guard] of [
    ['authGuard', authGuard],
    ['adminGuard', adminGuard],
  ] as const) {
    it(`${name}: chưa đăng nhập thì về trang đăng nhập, không gọi API`, async () => {
      setup();
      expect(await run(guard, '/quan-tri/lop-hoc')).toBe(
        '/dang-nhap?returnUrl=%2Fquan-tri%2Flop-hoc',
      );
    });

    it(`${name}: token hết hạn hoặc tài khoản bị khóa thì về trang đăng nhập`, async () => {
      const http = setup('cu');
      const result = run(guard, '/quan-tri');
      http.expectOne('/api/auth/me').flush({}, { status: 401, statusText: 'Unauthorized' });
      expect(await result).toBe('/dang-nhap?returnUrl=%2Fquan-tri&lyDo=het-phien');
    });

    it(`${name}: mất kết nối thì không cho vào nhưng vẫn giữ token`, async () => {
      const http = setup('jwt');
      const result = run(guard, '/quan-tri');
      http.expectOne('/api/auth/me').error(new ProgressEvent('error'));
      expect(await result).toBe('/dang-nhap?returnUrl=%2Fquan-tri&lyDo=ket-noi');
      expect(sessionStorage.getItem(TOKEN_KEY)).toBe('jwt');
    });

    it(`${name}: cho QTV vào`, async () => {
      const http = setup('jwt');
      const result = run(guard, '/quan-tri/tai-khoan');
      flushMe(http, 'ADMIN');
      expect(await result).toBe(true);
    });
  }

  it('authGuard: cho NV vào và chỉ gọi API-02 một lần', async () => {
    const http = setup('jwt');
    const first = run(authGuard, '/quan-tri');
    flushMe(http, 'STAFF');
    expect(await first).toBe(true);
    expect(await run(authGuard, '/quan-tri')).toBe(true);
  });

  it('adminGuard: NV bị đưa tới trang không có quyền', async () => {
    const http = setup('jwt');
    const result = run(adminGuard, '/quan-tri/tai-khoan');
    flushMe(http, 'STAFF');
    expect(await result).toBe('/quan-tri/khong-co-quyen');
  });
});
