import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { API_BASE_URL } from './api.config';
import { ApiError } from './api-error';
import { ApiService } from './api.service';
import { authInterceptor } from './auth.interceptor';
import { AuthService, TOKEN_KEY } from './auth.service';

const BASE = 'http://api.test/api/v1';
const unauthorized = { status: 401, statusText: 'Unauthorized' };

describe('authInterceptor', () => {
  let api: ApiService;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;
  const target = () => String(navigate.mock.calls[0]?.[0]);

  beforeEach(() => {
    sessionStorage.setItem(TOKEN_KEY, 'jwt-1');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: BASE },
      ],
    });
    api = TestBed.inject(ApiService);
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  const authHeader = (method: string, path: string) => {
    const req = http.expectOne({ method, url: BASE + path });
    req.flush({});
    return req.request.headers.get('Authorization');
  };

  it('gắn token cho API nội bộ', () => {
    api.get('/classes').subscribe();
    expect(authHeader('GET', '/classes')).toBe('Bearer jwt-1');
    api.post('/languages', {}).subscribe();
    expect(authHeader('POST', '/languages')).toBe('Bearer jwt-1');
    api.post('/registrations/check-eligibility', {}).subscribe();
    expect(authHeader('POST', '/registrations/check-eligibility')).toBe('Bearer jwt-1');
  });

  it('không gửi token tới API công khai', () => {
    for (const path of [
      '/public/classes',
      '/public/courses/1',
      '/languages',
      '/programs',
      '/levels',
    ]) {
      api.get(path).subscribe();
      expect(authHeader('GET', path), path).toBeNull();
    }
    for (const path of ['/auth/login', '/public/registrations/lookup']) {
      api.post(path, {}).subscribe();
      expect(authHeader('POST', path), path).toBeNull();
    }
    api.post('/registrations/check-eligibility', {}, { isPublic: true }).subscribe();
    expect(authHeader('POST', '/registrations/check-eligibility')).toBeNull();
  });

  it('không gửi token ra địa chỉ khác Backend', () => {
    for (const url of ['https://example.com/classes', `${BASE}-khac/classes`]) {
      TestBed.inject(HttpClient).get(url).subscribe();
      const req = http.expectOne(url);
      expect(req.request.headers.has('Authorization')).toBe(false);
      req.flush({});
    }
  });

  it('401 thì xóa phiên, về trang đăng nhập và nơi gọi vẫn nhận được lỗi', () => {
    vi.spyOn(TestBed.inject(Router), 'url', 'get').mockReturnValue('/quan-tri/lop-hoc');
    let error: ApiError | undefined;
    api.get('/classes').subscribe({ error: (e) => (error = e) });
    http
      .expectOne(`${BASE}/classes`)
      .flush({ error: { code: 'UNAUTHORIZED', message: 'Hết hạn' } }, unauthorized);

    expect(error).toMatchObject({ status: 401, code: 'UNAUTHORIZED', message: 'Hết hạn' });
    expect(TestBed.inject(AuthService).token()).toBeNull();
    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(target()).toBe('/dang-nhap?returnUrl=%2Fquan-tri%2Flop-hoc&lyDo=het-phien');
  });

  it('nhiều yêu cầu cùng bị 401 thì chỉ chuyển trang một lần', () => {
    api.get('/classes').subscribe({ error: () => undefined });
    api.get('/courses').subscribe({ error: () => undefined });
    http.expectOne(`${BASE}/classes`).flush({}, unauthorized);
    http.expectOne(`${BASE}/courses`).flush({}, unauthorized);
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it('401 của phiên cũ không xóa phiên vừa đăng nhập lại', () => {
    const auth = TestBed.inject(AuthService);
    api.get('/classes').subscribe({ error: () => undefined });
    auth.login('a@b.vn', 'x').subscribe();
    http.expectOne(`${BASE}/auth/login`).flush({ accessToken: 'jwt-2', account: {} });
    http.expectOne(`${BASE}/classes`).flush({}, unauthorized);
    expect(auth.token()).toBe('jwt-2');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('sai mật khẩu (401 của API-01) và lỗi 403 không xóa phiên', () => {
    api.post('/auth/login', {}).subscribe({ error: () => undefined });
    http.expectOne(`${BASE}/auth/login`).flush({}, unauthorized);
    api.get('/accounts').subscribe({ error: () => undefined });
    http.expectOne(`${BASE}/accounts`).flush({}, { status: 403, statusText: 'Forbidden' });
    expect(TestBed.inject(AuthService).token()).toBe('jwt-1');
    expect(navigate).not.toHaveBeenCalled();
  });
});
