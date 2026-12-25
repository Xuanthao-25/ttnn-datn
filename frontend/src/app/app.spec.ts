import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, TitleStrategy, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { API_BASE_URL } from './core/api.config';
import { authInterceptor } from './core/auth.interceptor';
import { TOKEN_KEY } from './core/auth.service';
import { Role } from './core/models';
import { PageTitleStrategy } from './core/page-title.strategy';

// Chạy bộ route thật với Backend giả, để kiểm tra menu, phân quyền và đăng nhập ghép với nhau
const account = (role: Role) => ({
  id: 1,
  email: 'a@b.vn',
  fullName: 'Nguyễn Minh Tâm',
  role,
  isActive: true,
  createdAt: '',
});

async function open(url: string, role?: Role) {
  sessionStorage.clear();
  if (role) sessionStorage.setItem(TOKEN_KEY, 'jwt');
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes, withComponentInputBinding()),
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
      { provide: API_BASE_URL, useValue: '/api' },
      { provide: TitleStrategy, useExisting: PageTitleStrategy },
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const harness = await RouterTestingHarness.create();
  const navigation = harness.navigateByUrl(url);
  if (role) {
    await vi.waitFor(() => http.expectOne('/api/auth/me').flush(account(role)));
  }
  await navigation;
  harness.detectChanges();
  for (const req of http.match((r) => r.url === '/api/accounts')) {
    req.flush({ items: [account('ADMIN')], meta: { page: 1, limit: 20, total: 1 } });
  }
  await harness.fixture.whenStable();
  return {
    harness,
    http,
    router: TestBed.inject(Router),
    page: harness.fixture.nativeElement as HTMLElement,
  };
}

const menuOf = (page: HTMLElement) =>
  [...page.querySelectorAll('mat-sidenav a.link')].map((a) => a.lastChild?.textContent?.trim());

describe('Ứng dụng', () => {
  afterEach(() => sessionStorage.clear());

  it('QTV thấy đủ 9 mục menu và mở được trang của QTV', async () => {
    const { page, router } = await open('/quan-tri/tai-khoan', 'ADMIN');
    expect(router.url).toBe('/quan-tri/tai-khoan');
    expect(menuOf(page)).toHaveLength(9);
    expect(page.textContent).toContain('Quản trị viên');
    expect(TestBed.inject(Title).getTitle()).toBe('Tài khoản | Trung tâm ngoại ngữ');
  });

  it('NV chỉ thấy 5 mục Vận hành; mở trang của QTV thì tới trang không có quyền', async () => {
    const { page, router } = await open('/quan-tri/tai-khoan', 'STAFF');
    expect(router.url).toBe('/quan-tri/khong-co-quyen');
    expect(menuOf(page)).toEqual(['Phiếu giữ chỗ', 'Lớp học', 'Học viên', 'Khóa học', 'Giáo viên']);
    expect(page.textContent).toContain('Bạn không có quyền truy cập trang này');
  });

  it('đăng nhập đúng thì lưu token và quay lại trang đang mở dở', async () => {
    const { harness, http, page, router } = await open('/quan-tri/lop-hoc');
    expect(router.url).toBe('/dang-nhap?returnUrl=%2Fquan-tri%2Flop-hoc');

    const fill = (id: string, value: string) => {
      const input = page.querySelector<HTMLInputElement>(`#${id}`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const submit = () => page.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    fill('email', 'a@b.vn');
    fill('password', 'sai');
    submit();
    http
      .expectOne('/api/auth/login')
      .flush(
        { error: { code: 'UNAUTHORIZED', message: 'Email hoặc mật khẩu không đúng' } },
        { status: 401, statusText: 'Unauthorized' },
      );
    await harness.fixture.whenStable();
    expect(page.querySelector('[role=alert]')?.textContent).toContain(
      'Email hoặc mật khẩu không đúng',
    );
    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();

    fill('password', 'dung');
    submit();
    http
      .expectOne('/api/auth/login')
      .flush({ accessToken: 'moi', expiresIn: 28800, account: account('STAFF') });
    await vi.waitFor(() => expect(router.url).toBe('/quan-tri/lop-hoc'));
    expect(sessionStorage.getItem(TOKEN_KEY)).toBe('moi');
  });

  it('địa chỉ lạ thì hiện trang không tìm thấy', async () => {
    const { page } = await open('/khong-co-trang-nay');
    expect(page.textContent).toContain('Không tìm thấy trang');
  });
});
